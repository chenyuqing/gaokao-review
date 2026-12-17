import Foundation
import PDFKit

public struct GenerationRequest: Sendable {
    public var pdfURL: URL
    public var title: String
    public var subject: SubjectKind
    public var grade: String
    public var edition: String
    public var selectedUnits: [TOCItem]
    public var endpoint: LLMEndpointProfile?
    public var apiKeyOverride: String?
    public var synthesizeAudio: Bool

    public init(
        pdfURL: URL,
        title: String,
        subject: SubjectKind,
        grade: String = "",
        edition: String = "",
        selectedUnits: [TOCItem],
        endpoint: LLMEndpointProfile?,
        apiKeyOverride: String? = nil,
        synthesizeAudio: Bool = true
    ) {
        self.pdfURL = pdfURL
        self.title = title
        self.subject = subject
        self.grade = grade
        self.edition = edition
        self.selectedUnits = selectedUnits
        self.endpoint = endpoint
        self.apiKeyOverride = apiKeyOverride
        self.synthesizeAudio = synthesizeAudio
    }
}

public struct GenerationProgress: Codable, Sendable {
    public var stage: String
    public var message: String
    public var fraction: Double
}

public final class SubjectGenerator: @unchecked Sendable {
    private let store: BookLibraryStore
    private let llm: LLMClient

    public init(store: BookLibraryStore, llm: LLMClient) {
        self.store = store
        self.llm = llm
    }

    public func generate(
        request: GenerationRequest,
        onProgress: @escaping @Sendable (GenerationProgress) -> Void
    ) async throws -> LivebookPackage {
        let doc = try PDFBookExtractor.openDocument(at: request.pdfURL)
        let sha = try PDFBookExtractor.sha256Hex(of: request.pdfURL)
        let bookId = "book-" + String(sha.prefix(12)) + "-" + String(Int(Date().timeIntervalSince1970))
        let bookDir = store.bookDirectory(for: bookId)
        try FileManager.default.createDirectory(at: bookDir, withIntermediateDirectories: true)

        let tocAll = PDFBookExtractor.extractTOC(doc: doc)
        let targetUnits = request.selectedUnits.isEmpty
            ? Array(tocAll.prefix(1))
            : request.selectedUnits

        let nowISO = ISO8601DateFormatter().string(from: Date())
        let basePkg = LivebookPackage(
            id: bookId,
            title: request.title.isEmpty ? request.pdfURL.deletingPathExtension().lastPathComponent : request.title,
            subtitle: "\(request.subject.rawValue)交互活页",
            subject: request.subject,
            grade: request.grade,
            edition: request.edition.isEmpty ? "\(request.subject.rawValue)教材" : request.edition,
            createdAt: nowISO,
            sourcePdfName: request.pdfURL.lastPathComponent,
            sourceSha256: sha,
            pageCount: doc.pageCount,
            toc: tocAll,
            units: []
        )
        try store.saveBook(basePkg, sourcePdfURL: request.pdfURL)

        let totalUnits = max(1, targetUnits.count)
        var generatedUnits: [LivebookUnit] = []

        for (uIdx, tocItem) in targetUnits.enumerated() {
            let unitBase = Double(uIdx) / Double(totalUnits)
            let unitSpan = 1.0 / Double(totalUnits)

            onProgress(GenerationProgress(
                stage: "extracting",
                message: "正在提取「\(tocItem.title)」原页图像与文字坐标（P.\(tocItem.startPage)–\(tocItem.endPage)）…",
                fraction: unitBase + unitSpan * 0.12
            ))

            let clampedStart = max(1, min(doc.pageCount, tocItem.startPage))
            let clampedEnd = max(clampedStart, min(doc.pageCount, min(tocItem.endPage, clampedStart + 14)))
            var pageDataMap: [Int: PDFPageData] = [:]
            for p in clampedStart...clampedEnd {
                let pageData = try store.ensurePageAssets(bookId: bookId, pageNumber: p)
                pageDataMap[p] = pageData
            }

            var unit: LivebookUnit
            if let endpoint = request.endpoint {
                onProgress(GenerationProgress(
                    stage: "generating",
                    message: "正在调用 \(endpoint.model) 构建「\(tocItem.title)」的\(request.subject.rawValue) 3D 场景与交互内容…",
                    fraction: unitBase + unitSpan * 0.35
                ))
                unit = try await generateWithLLM(
                    unitIndex: uIdx,
                    tocItem: tocItem,
                    subject: request.subject,
                    bookTitle: basePkg.title,
                    pages: (clampedStart...clampedEnd).compactMap { pageDataMap[$0] },
                    endpoint: endpoint,
                    apiKeyOverride: request.apiKeyOverride
                )
            } else {
                onProgress(GenerationProgress(
                    stage: "generating",
                    message: "正在离线生成「\(tocItem.title)」本地结构与交互舞台…",
                    fraction: unitBase + unitSpan * 0.45
                ))
                unit = buildOfflineFallbackUnit(
                    unitIndex: uIdx,
                    tocItem: tocItem,
                    subject: request.subject,
                    pages: (clampedStart...clampedEnd).compactMap { pageDataMap[$0] }
                )
            }

            onProgress(GenerationProgress(
                stage: "anchoring",
                message: "正在将原页填空精确锚定到课本坐标…",
                fraction: unitBase + unitSpan * 0.68
            ))
            unit = anchorPageBlanks(unit: unit, pages: pageDataMap, fallbackRange: clampedStart...clampedEnd)

            if request.synthesizeAudio {
                onProgress(GenerationProgress(
                    stage: "speech",
                    message: "正在合成「\(tocItem.title)」本地语音与时间轴…",
                    fraction: unitBase + unitSpan * 0.80
                ))
                unit = await synthesizeUnitAudio(
                    unit: unit,
                    unitIndex: uIdx,
                    subject: request.subject,
                    bookDir: bookDir
                )
            }
            generatedUnits.append(unit)
        }

        var finalPkg = basePkg
        finalPkg.units = generatedUnits
        try store.saveBook(finalPkg, sourcePdfURL: nil)

        onProgress(GenerationProgress(stage: "done", message: "活页生成完成！", fraction: 1.0))
        return finalPkg
    }

    // MARK: - LLM Generation & Validation

    private func generateWithLLM(
        unitIndex: Int,
        tocItem: TOCItem,
        subject: SubjectKind,
        bookTitle: String,
        pages: [PDFPageData],
        endpoint: LLMEndpointProfile,
        apiKeyOverride: String?
    ) async throws -> LivebookUnit {
        let adapter = SubjectAdapters.profile(for: subject)
        let systemPrompt = buildSystemPrompt(subject: subject, adapter: adapter)
        let userPrompt = buildUserPrompt(bookTitle: bookTitle, tocItem: tocItem, subject: subject, pages: pages)

        let firstRaw = try await llm.complete(
            profile: endpoint,
            messages: [
                ["role": "system", "content": systemPrompt],
                ["role": "user", "content": userPrompt]
            ],
            jsonMode: true,
            temperature: 0.25,
            overrideKey: apiKeyOverride
        )

        if let parsed = decodeResilientUnit(rawText: firstRaw, unitIndex: unitIndex, tocItem: tocItem, subject: subject, pages: pages) {
            return parsed
        }

        // Retry once with explicit repair instruction
        let repairRaw = try await llm.complete(
            profile: endpoint,
            messages: [
                ["role": "system", "content": "你是严谨的 JSON 修复助手，只输出单个合法 JSON 对象，不要包含任何解释或 Markdown 围栏。"],
                ["role": "user", "content": "请把下面内容修复为完全合法、包含 title、summary、stageSpec、sections、keyConcepts、quizzes、pageBlanks、inquiryTasks 字段的 JSON：\n\n" + String(firstRaw.prefix(7000))]
            ],
            jsonMode: true,
            temperature: 0.1,
            overrideKey: apiKeyOverride
        )
        if let repaired = decodeResilientUnit(rawText: repairRaw, unitIndex: unitIndex, tocItem: tocItem, subject: subject, pages: pages) {
            return repaired
        }
        throw LLMError.invalidResponse("模型两次返回均未能解析为有效学科活页 JSON")
    }

    private func buildSystemPrompt(subject: SubjectKind, adapter: SubjectProfile) -> String {
        """
        你是「西瓜活页」全学科交互式立体教材架构师。当前学科是【\(subject.rawValue)】。
        请根据教材页面文字，生成一个完整的单课交互活页 JSON 对象（不要输出 Markdown 之外的多余说明）。

        学科设计要求：
        \(adapter.sceneGuidance)

        请严格返回如下结构的单个 JSON 对象：
        {
          "title": "本单元/本课标题",
          "subtitle": "中文副标题或核心主旨",
          "summary": "2句话概括核心知识与能力目标",
          "stageSpec": {
            "headlineHighlight": "主标题中需要金色下划线高亮的2-8字关键词",
            "sceneObjects": [
              {
                "id": "obj1",
                "kind": "prism|cone|cylinder|sphere|plane|vector|atom|bond|cell|helix|terrain|pillar|arch|scroll|building|tree|book_card|wave|ramp|block",
                "label": "三维物体简短标签",
                "color": "#148b67",
                "position": [0, 1.0, 0],
                "scale": [1.5, 1.5, 1.5],
                "rotation": [0, 0, 0],
                "sectionIndex": 0,
                "motion": "bob|orbit|pulse|slide|rotate|none",
                "paramBind": "可选：关联到 controls 中的 key"
              }
            ],
            "interactivePins": [
              {
                "title": "图钉短标题(2-8字)",
                "subtitle": "图钉中文说明",
                "xPercent": 22,
                "yPercent": 56,
                "icon": "BookOpen",
                "sectionIndex": 0,
                "pageNumber": 1,
                "clueLineIndex": 0
              }
            ],
            "controls": [
              {"key": "angle", "label": "核心参数", "unit": "°", "min": 10, "max": 60, "step": 5, "value": 30}
            ],
            "diagramNodes": [
              {"id": "n1", "title": "节点名称", "detail": "节点核心要点", "xPercent": 20, "yPercent": 35, "tone": "#148b67", "sectionIndex": 0}
            ],
            "diagramEdges": [
              {"from": "n1", "to": "n2", "label": "因果/推导"}
            ]
          },
          "sections": [
            {
              "title": "分幕/知识点标题",
              "subtitle": "简明副标题",
              "pageNumber": 1,
              "cues": [
                {
                  "text": "原文或精讲句（英语科放英文原句，其他学科放教材核心句/精讲句）",
                  "note": "中文译文或深度批注解析",
                  "pageNumber": 1,
                  "focusTerm": "可关联 keyConcepts 中的 term"
                }
              ]
            }
          ],
          "keyConcepts": [
            {
              "term": "核心词汇/公式/概念",
              "symbol": "音标、公式符号或时代标记",
              "meaning": "简洁精准释义",
              "example": "教材原句或典型例证",
              "pageNumber": 1,
              "sectionIndex": 0,
              "cueIndex": 0
            }
          ],
          "quizzes": [
            {
              "category": "理解辨析|规律应用|概念检验",
              "question": "题干",
              "options": ["选项A", "选项B", "选项C"],
              "correctIndex": 0,
              "explanation": "解析说明",
              "sectionIndex": 0,
              "cueIndex": 0,
              "pageNumber": 1
            }
          ],
          "pageBlanks": [
            {
              "pageNumber": 1,
              "prompt": "根据课本原文完成填空：___ ...",
              "anchorQuote": "课本该行包含空缺位置的原文片段(8-25字)",
              "targetPhrase": "空缺处正确答案词组",
              "options": ["干扰项1", "正确答案", "干扰项2"],
              "correctIndex": 1,
              "explanation": "为什么选这一项"
            }
          ],
          "inquiryTasks": [
            {
              "title": "探究/写作/综合应用任务",
              "pageNumber": 1,
              "prompts": ["思考角度1", "思考角度2", "思考角度3"],
              "starters": ["参考句式或思路提示1", "参考句式或思路提示2"],
              "selfChecks": ["我能理解核心原理", "我能完成课本原页填空", "我能用自己的话解释重点知识"]
            }
          ]
        }
        注意：
        - sections 建议 3 到 5 个分幕，每幕 3 到 5 条 cues。
        - interactivePins 坐标 xPercent 在 14..86 之间，yPercent 在 38..78 之间，彼此横向错开至少 16% 以避免重叠。
        - sceneObjects 至少 5 个立体对象，position x 在 -7..7, y 在 0.4..4.5, z 在 -5..5 之间。
        - keyConcepts 4 到 10 个；quizzes 3 到 6 题；pageBlanks 3 到 6 个，优先引用真实出现的原文片段作为 anchorQuote。
        - 所有 pageNumber 必须落在提供的教材页码范围内。
        """
    }

    private func buildUserPrompt(bookTitle: String, tocItem: TOCItem, subject: SubjectKind, pages: [PDFPageData]) -> String {
        var pageTexts: [String] = []
        var budget = 14000
        for p in pages {
            let text = p.plainText.trimmingCharacters(in: .whitespacesAndNewlines)
            let snippet = text.isEmpty ? "（本页主要为插图或公式）" : String(text.prefix(1800))
            let block = "=== 第 \(p.pageNumber) 页 ===\n\(snippet)"
            if budget - block.count < 0 { break }
            budget -= block.count
            pageTexts.append(block)
        }
        return """
        教材名称：\(bookTitle)
        学科：\(subject.rawValue)
        当前章节：\(tocItem.title)（第 \(tocItem.startPage) 页至第 \(tocItem.endPage) 页）

        以下是课本原页提取文字，请生成该章节的完整交互活页 JSON：
        \(pageTexts.joined(separator: "\n\n"))
        """
    }

    // MARK: - Resilient Decoder & Normalizer

    public func decodeResilientUnit(
        rawText: String,
        unitIndex: Int,
        tocItem: TOCItem,
        subject: SubjectKind,
        pages: [PDFPageData]
    ) -> LivebookUnit? {
        guard let jsonStr = LLMClient.extractJSONObject(from: rawText),
              let data = jsonStr.data(using: .utf8),
              let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else {
            return nil
        }
        let adapter = SubjectAdapters.profile(for: subject)
        let defaultPage = pages.first?.pageNumber ?? tocItem.startPage
        let minPage = pages.first?.pageNumber ?? tocItem.startPage
        let maxPage = pages.last?.pageNumber ?? tocItem.endPage
        let clampPage: (Int) -> Int = { p in max(minPage, min(maxPage, p)) }

        let title = str(root["title"], fallback: tocItem.title)
        let subtitle = str(root["subtitle"], fallback: "\(subject.rawValue) · P.\(minPage)–\(maxPage)")
        let summary = str(root["summary"], fallback: "围绕「\(title)」展开三维模型演示、交互课堂探索、原页精读与填空自测。")

        // Sections
        var sections: [LessonSection] = []
        if let rawSecs = root["sections"] as? [[String: Any]] {
            for (sIdx, sec) in rawSecs.enumerated() {
                let sPage = clampPage(intVal(sec["pageNumber"], fallback: defaultPage))
                let sTitle = str(sec["title"], fallback: "第 \(sIdx + 1) 幕")
                let sSub = str(sec["subtitle"], fallback: title)
                var cues: [LessonCue] = []
                if let rawCues = sec["cues"] as? [[String: Any]] {
                    for c in rawCues {
                        let cText = str(c["text"], fallback: "")
                        guard !cText.isEmpty else { continue }
                        let cNote = str(c["note"], fallback: "")
                        let cPage = clampPage(intVal(c["pageNumber"], fallback: sPage))
                        let lang = SpeechSynthesizer.detectLanguage(for: cText, preferred: adapter.preferredSpeechLang)
                        let focus = (c["focusTerm"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
                        cues.append(LessonCue(text: cText, note: cNote, pageNumber: cPage, lang: lang, focusTerm: focus?.isEmpty == true ? nil : focus))
                    }
                }
                if cues.isEmpty {
                    cues.append(LessonCue(text: sTitle, note: sSub, pageNumber: sPage, lang: adapter.preferredSpeechLang))
                }
                sections.append(LessonSection(title: sTitle, subtitle: sSub, pageNumber: sPage, cues: cues))
            }
        }
        if sections.isEmpty {
            return nil
        }

        // StageSpec
        let rawStage = (root["stageSpec"] as? [String: Any]) ?? [:]
        var sceneObjects: [SceneObject] = []
        if let rawObjs = rawStage["sceneObjects"] as? [[String: Any]] {
            for (idx, o) in rawObjs.enumerated() {
                let pos = vec3(o["position"], fallback: [Double(idx % 3 - 1) * 3.0, 1.2, Double(idx / 3 - 1) * 2.0])
                let scl = vec3(o["scale"], fallback: [1.3, 1.3, 1.3]).map { max(0.15, min(8.0, $0)) }
                let rot = vec3(o["rotation"], fallback: [0, 0, 0])
                sceneObjects.append(SceneObject(
                    id: str(o["id"], fallback: "obj-\(idx)"),
                    kind: str(o["kind"], fallback: "prism"),
                    label: str(o["label"], fallback: ""),
                    color: str(o["color"], fallback: adapter.themeColor),
                    position: pos,
                    scale: scl,
                    rotation: rot,
                    sectionIndex: max(0, min(sections.count - 1, intVal(o["sectionIndex"], fallback: idx % sections.count))),
                    motion: str(o["motion"], fallback: "bob"),
                    paramBind: o["paramBind"] as? String,
                    opacity: (o["opacity"] as? NSNumber)?.doubleValue
                ))
            }
        }
        if sceneObjects.isEmpty {
            sceneObjects = defaultSceneObjects(for: subject, sections: sections, themeColor: adapter.themeColor)
        }

        var controls: [ControlParam] = []
        if let rawCtrls = rawStage["controls"] as? [[String: Any]] {
            for (idx, c) in rawCtrls.enumerated() {
                let minV = dblVal(c["min"], fallback: 0)
                let maxV = max(minV + 1, dblVal(c["max"], fallback: 100))
                let val = max(minV, min(maxV, dblVal(c["value"], fallback: (minV + maxV) / 2)))
                controls.append(ControlParam(
                    key: str(c["key"], fallback: "p\(idx)"),
                    label: str(c["label"], fallback: "参数 \(idx + 1)"),
                    unit: str(c["unit"], fallback: ""),
                    min: minV,
                    max: maxV,
                    step: max(0.05, dblVal(c["step"], fallback: (maxV - minV) / 10)),
                    value: val
                ))
            }
        }
        if controls.isEmpty { controls = adapter.defaultControls }

        var pins: [ScenePin] = []
        if let rawPins = rawStage["interactivePins"] as? [[String: Any]] {
            for (idx, p) in rawPins.enumerated() {
                let sIdx = max(0, min(sections.count - 1, intVal(p["sectionIndex"], fallback: idx % sections.count)))
                let maxLine = max(0, sections[sIdx].cues.count - 1)
                pins.append(ScenePin(
                    id: "pin-\(idx)",
                    title: str(p["title"], fallback: sections[sIdx].title),
                    subtitle: str(p["subtitle"], fallback: sections[sIdx].subtitle),
                    xPercent: max(12, min(88, dblVal(p["xPercent"], fallback: 18 + Double(idx) * (64.0 / Double(max(1, sections.count - 1)))))),
                    yPercent: max(36, min(78, dblVal(p["yPercent"], fallback: idx % 2 == 0 ? 48 : 66))),
                    icon: str(p["icon"], fallback: adapter.pinIcons[idx % adapter.pinIcons.count]),
                    sectionIndex: sIdx,
                    pageNumber: clampPage(intVal(p["pageNumber"], fallback: sections[sIdx].pageNumber)),
                    clueLineIndex: max(0, min(maxLine, intVal(p["clueLineIndex"], fallback: 0)))
                ))
            }
        }
        if pins.isEmpty {
            pins = defaultPins(sections: sections, adapter: adapter)
        }

        var diagramNodes: [DiagramNode] = []
        if let rawNodes = rawStage["diagramNodes"] as? [[String: Any]] {
            for (idx, n) in rawNodes.enumerated() {
                diagramNodes.append(DiagramNode(
                    id: str(n["id"], fallback: "n\(idx)"),
                    title: str(n["title"], fallback: sections[idx % sections.count].title),
                    detail: str(n["detail"], fallback: ""),
                    xPercent: max(12, min(88, dblVal(n["xPercent"], fallback: 20 + Double(idx) * 20))),
                    yPercent: max(30, min(78, dblVal(n["yPercent"], fallback: idx % 2 == 0 ? 42 : 64))),
                    tone: str(n["tone"], fallback: adapter.themeColor),
                    sectionIndex: max(0, min(sections.count - 1, intVal(n["sectionIndex"], fallback: idx % sections.count)))
                ))
            }
        }
        if diagramNodes.isEmpty {
            diagramNodes = pins.enumerated().map { idx, pin in
                DiagramNode(
                    id: "n\(idx + 1)",
                    title: pin.title,
                    detail: pin.subtitle,
                    xPercent: pin.xPercent,
                    yPercent: pin.yPercent,
                    tone: ["#148b67", "#4770d8", "#e88229", "#dd5360", "#7a5af8"][idx % 5],
                    sectionIndex: pin.sectionIndex
                )
            }
        }

        var diagramEdges: [DiagramEdge] = []
        if let rawEdges = rawStage["diagramEdges"] as? [[String: Any]] {
            for e in rawEdges {
                let from = str(e["from"], fallback: "")
                let to = str(e["to"], fallback: "")
                if !from.isEmpty && !to.isEmpty {
                    diagramEdges.append(DiagramEdge(from: from, to: to, label: e["label"] as? String))
                }
            }
        }
        if diagramEdges.isEmpty && diagramNodes.count > 1 {
            for idx in 0..<(diagramNodes.count - 1) {
                diagramEdges.append(DiagramEdge(from: diagramNodes[idx].id, to: diagramNodes[idx + 1].id, label: nil))
            }
        }

        let stageSpec = StageSpec(
            themeColor: str(rawStage["themeColor"], fallback: adapter.themeColor),
            skyColor: str(rawStage["skyColor"], fallback: adapter.skyColor),
            groundColor: str(rawStage["groundColor"], fallback: adapter.groundColor),
            headlineHighlight: str(rawStage["headlineHighlight"], fallback: String(title.suffix(min(6, title.count)))),
            visualKind: adapter.visualKind,
            sceneObjects: sceneObjects,
            interactivePins: pins,
            controls: controls,
            diagramNodes: diagramNodes,
            diagramEdges: diagramEdges
        )

        // KeyConcepts
        var concepts: [KeyConcept] = []
        if let rawConcepts = root["keyConcepts"] as? [[String: Any]] {
            for (idx, c) in rawConcepts.enumerated() {
                let term = str(c["term"], fallback: "")
                guard !term.isEmpty else { continue }
                let sIdx = max(0, min(sections.count - 1, intVal(c["sectionIndex"], fallback: idx % sections.count)))
                let cIdx = max(0, min(sections[sIdx].cues.count - 1, intVal(c["cueIndex"], fallback: 0)))
                concepts.append(KeyConcept(
                    id: "kc-\(unitIndex)-\(idx)",
                    term: term,
                    symbol: str(c["symbol"], fallback: ""),
                    meaning: str(c["meaning"], fallback: ""),
                    example: str(c["example"], fallback: sections[sIdx].cues[cIdx].text),
                    pageNumber: clampPage(intVal(c["pageNumber"], fallback: sections[sIdx].pageNumber)),
                    sectionIndex: sIdx,
                    cueIndex: cIdx
                ))
            }
        }

        // Quizzes
        var quizzes: [QuizQuestion] = []
        if let rawQuizzes = root["quizzes"] as? [[String: Any]] {
            for (idx, q) in rawQuizzes.enumerated() {
                let qText = str(q["question"], fallback: "")
                let opts = (q["options"] as? [Any])?.map { String(describing: $0) } ?? []
                guard !qText.isEmpty && opts.count >= 2 else { continue }
                let sIdx = max(0, min(sections.count - 1, intVal(q["sectionIndex"], fallback: idx % sections.count)))
                let cIdx = max(0, min(sections[sIdx].cues.count - 1, intVal(q["cueIndex"], fallback: 0)))
                quizzes.append(QuizQuestion(
                    category: str(q["category"], fallback: "随堂理解"),
                    question: qText,
                    options: opts,
                    correctIndex: max(0, min(opts.count - 1, intVal(q["correctIndex"], fallback: 0))),
                    explanation: str(q["explanation"], fallback: "对照课本原文与精讲段落核对答案。"),
                    sectionIndex: sIdx,
                    cueIndex: cIdx,
                    pageNumber: clampPage(intVal(q["pageNumber"], fallback: sections[sIdx].pageNumber))
                ))
            }
        }

        // PageBlanks
        var blanks: [PageBlank] = []
        if let rawBlanks = root["pageBlanks"] as? [[String: Any]] {
            for (idx, b) in rawBlanks.enumerated() {
                let opts = (b["options"] as? [Any])?.map { String(describing: $0) } ?? []
                guard opts.count >= 2 else { continue }
                let correctIdx = max(0, min(opts.count - 1, intVal(b["correctIndex"], fallback: 0)))
                let target = str(b["targetPhrase"], fallback: opts[correctIdx])
                blanks.append(PageBlank(
                    id: "blank-\(unitIndex)-\(idx)",
                    pageNumber: clampPage(intVal(b["pageNumber"], fallback: defaultPage)),
                    prompt: str(b["prompt"], fallback: "完成原页重点填空：___"),
                    anchorQuote: str(b["anchorQuote"], fallback: target),
                    targetPhrase: target,
                    options: opts,
                    correctIndex: correctIdx,
                    explanation: str(b["explanation"], fallback: "结合课本上下文理解该知识点。"),
                    xPercent: 18,
                    yPercent: 25,
                    widthPercent: 16
                ))
            }
        }
        if blanks.isEmpty {
            blanks = buildDefaultBlanks(unitIndex: unitIndex, sections: sections, concepts: concepts)
        }

        // InquiryTasks
        var tasks: [InquiryTask] = []
        if let rawTasks = root["inquiryTasks"] as? [[String: Any]] {
            for t in rawTasks {
                let prompts = (t["prompts"] as? [Any])?.map { String(describing: $0) } ?? []
                let starters = (t["starters"] as? [Any])?.map { String(describing: $0) } ?? []
                let checks = (t["selfChecks"] as? [Any])?.map { String(describing: $0) } ?? []
                tasks.append(InquiryTask(
                    title: str(t["title"], fallback: "主题探究与表达"),
                    pageNumber: clampPage(intVal(t["pageNumber"], fallback: maxPage)),
                    prompts: prompts.isEmpty ? ["梳理核心思路", "举例说明关键结论"] : prompts,
                    starters: starters.isEmpty ? ["本节重点围绕…", "通过对比可以发现…"] : starters,
                    selfChecks: checks.isEmpty ? ["我能独立复述核心知识点", "我已完成课本原页填空"] : checks
                ))
            }
        }
        if tasks.isEmpty {
            tasks = [
                InquiryTask(
                    title: "\(title) · 巩固与自评",
                    pageNumber: maxPage,
                    prompts: ["用自己的话总结本课最核心的 2 条规律或观点", "结合生活或学科实例举一个具体应用"],
                    starters: ["本课的核心概念是…", "在实际问题中，它表现为…"],
                    selfChecks: ["我能定位课本中的关键段落", "我已完成原页填空和随堂练习"]
                )
            ]
        }

        return LivebookUnit(
            id: "unit-\(unitIndex + 1)",
            title: title,
            subtitle: subtitle,
            startPage: minPage,
            endPage: maxPage,
            summary: summary,
            stageSpec: stageSpec,
            sections: sections,
            keyConcepts: concepts,
            quizzes: quizzes,
            pageBlanks: blanks,
            inquiryTasks: tasks,
            duration: Double(sections.flatMap(\.cues).count) * 4.0
        )
    }

    // MARK: - Offline Fallback Unit Builder

    private func buildOfflineFallbackUnit(
        unitIndex: Int,
        tocItem: TOCItem,
        subject: SubjectKind,
        pages: [PDFPageData]
    ) -> LivebookUnit {
        let adapter = SubjectAdapters.profile(for: subject)
        let selectedPages = Array(pages.prefix(5))
        var sections: [LessonSection] = []
        for p in selectedPages {
            let lineTexts = p.lines
                .map { $0.map(\.text).joined(separator: " ").trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { $0.count >= 4 }
            let picked = Array(lineTexts.prefix(4))
            let cues = (picked.isEmpty ? ["第 \(p.pageNumber) 页图文内容"] : picked).map { txt in
                LessonCue(
                    text: txt,
                    note: "第 \(p.pageNumber) 页提取正文 · 建议配置 LLM 端点生成深度精讲与题目",
                    pageNumber: p.pageNumber,
                    lang: SpeechSynthesizer.detectLanguage(for: txt, preferred: adapter.preferredSpeechLang)
                )
            }
            sections.append(LessonSection(
                title: "第 \(p.pageNumber) 页导读",
                subtitle: picked.first ?? tocItem.title,
                pageNumber: p.pageNumber,
                cues: cues
            ))
        }
        if sections.isEmpty {
            sections = [LessonSection(
                title: tocItem.title,
                subtitle: "\(subject.rawValue)导读",
                pageNumber: tocItem.startPage,
                cues: [LessonCue(text: tocItem.title, note: "本地快速导入模式", pageNumber: tocItem.startPage, lang: adapter.preferredSpeechLang)]
            )]
        }
        let pins = defaultPins(sections: sections, adapter: adapter)
        let nodes = pins.enumerated().map { idx, pin in
            DiagramNode(
                id: "n\(idx + 1)",
                title: pin.title,
                detail: pin.subtitle,
                xPercent: pin.xPercent,
                yPercent: pin.yPercent,
                tone: ["#148b67", "#4770d8", "#e88229", "#dd5360", "#7a5af8"][idx % 5],
                sectionIndex: pin.sectionIndex
            )
        }
        let edges = nodes.count > 1 ? (0..<(nodes.count - 1)).map { DiagramEdge(from: nodes[$0].id, to: nodes[$0 + 1].id) } : []
        let stageSpec = StageSpec(
            themeColor: adapter.themeColor,
            skyColor: adapter.skyColor,
            groundColor: adapter.groundColor,
            headlineHighlight: String(tocItem.title.suffix(min(6, tocItem.title.count))),
            visualKind: adapter.visualKind,
            sceneObjects: defaultSceneObjects(for: subject, sections: sections, themeColor: adapter.themeColor),
            interactivePins: pins,
            controls: adapter.defaultControls,
            diagramNodes: nodes,
            diagramEdges: edges
        )
        return LivebookUnit(
            id: "unit-\(unitIndex + 1)",
            title: tocItem.title,
            subtitle: "\(subject.rawValue) · P.\(tocItem.startPage)–\(tocItem.endPage)",
            startPage: tocItem.startPage,
            endPage: tocItem.endPage,
            summary: "已完成第 \(tocItem.startPage)–\(tocItem.endPage) 页本地图文提取与语音点读，可在右上角设置 LLM 端点一键生成智能题库与 3D 精讲。",
            stageSpec: stageSpec,
            sections: sections,
            keyConcepts: [],
            quizzes: [],
            pageBlanks: [],
            inquiryTasks: [
                InquiryTask(
                    title: "\(tocItem.title) · 学习笔记",
                    pageNumber: tocItem.endPage,
                    prompts: ["记录本节关键定义或原句", "总结易错点"],
                    starters: ["核心概念："],
                    selfChecks: ["我已通读本节原页"]
                )
            ],
            duration: Double(sections.flatMap(\.cues).count) * 3.5
        )
    }

    private func defaultSceneObjects(for subject: SubjectKind, sections: [LessonSection], themeColor: String) -> [SceneObject] {
        let palette = [themeColor, "#4770d8", "#e88229", "#dd5360", "#7a5af8"]
        let kindsBySubject: [SubjectKind: [String]] = [
            .chinese: ["mountain", "pavilion", "river", "scroll", "tree"],
            .math: ["axes", "prism", "cone", "plane", "vector"],
            .english: ["building", "tree", "desk", "book_card", "sign"],
            .physics: ["ramp", "block", "vector", "wave", "sphere"],
            .chemistry: ["atom", "bond", "beaker", "crystal", "atom"],
            .biology: ["cell", "sphere", "helix", "tree", "cell"],
            .history: ["timeline_pillar", "arch", "scroll", "building", "timeline_pillar"],
            .politics: ["pillar", "prism", "bridge", "pillar", "book_card"],
            .geography: ["globe", "terrain", "mountain", "river", "cloud"]
        ]
        let kinds = kindsBySubject[subject] ?? ["prism", "sphere", "cylinder", "book_card"]
        let count = max(3, min(5, sections.count))
        return (0..<count).map { idx in
            let x = -4.5 + Double(idx) * (9.0 / Double(max(1, count - 1)))
            let z = (idx % 2 == 0) ? -1.0 : 1.4
            return SceneObject(
                id: "preset-\(idx)",
                kind: kinds[idx % kinds.count],
                label: idx < sections.count ? sections[idx].title : "",
                color: palette[idx % palette.count],
                position: [x, 1.1, z],
                scale: [1.35, 1.35, 1.35],
                rotation: [0, 0, 0],
                sectionIndex: min(idx, sections.count - 1),
                motion: idx % 2 == 0 ? "bob" : "pulse",
                paramBind: nil,
                opacity: nil
            )
        }
    }

    private func defaultPins(sections: [LessonSection], adapter: SubjectProfile) -> [ScenePin] {
        let count = max(1, sections.count)
        return sections.enumerated().map { idx, sec in
            let x = count == 1 ? 50.0 : 16.0 + Double(idx) * (68.0 / Double(count - 1))
            let y = idx % 2 == 0 ? 48.0 : 66.0
            return ScenePin(
                id: "pin-\(idx)",
                title: sec.title,
                subtitle: sec.subtitle,
                xPercent: x,
                yPercent: y,
                icon: adapter.pinIcons[idx % adapter.pinIcons.count],
                sectionIndex: idx,
                pageNumber: sec.pageNumber,
                clueLineIndex: 0
            )
        }
    }

    private func buildDefaultBlanks(unitIndex: Int, sections: [LessonSection], concepts: [KeyConcept]) -> [PageBlank] {
        return concepts.prefix(3).enumerated().map { idx, kc in
            let distractors = concepts.filter { $0.term != kc.term }.prefix(2).map(\.term)
            let opts = ([kc.term] + distractors + ["以上皆非"]).prefix(3).map { $0 }
            return PageBlank(
                id: "blank-\(unitIndex)-\(idx)",
                pageNumber: kc.pageNumber,
                prompt: "对照课本填写关键概念：___（\(kc.meaning)）",
                anchorQuote: kc.example,
                targetPhrase: kc.term,
                options: opts,
                correctIndex: 0,
                explanation: "\(kc.term)：\(kc.meaning)",
                xPercent: 18,
                yPercent: 28,
                widthPercent: 16
            )
        }
    }

    // MARK: - Anchor Blanks & Synthesize Audio

    private func anchorPageBlanks(
        unit: LivebookUnit,
        pages: [Int: PDFPageData],
        fallbackRange: ClosedRange<Int>
    ) -> LivebookUnit {
        var out = unit
        var perPageCounts: [Int: Int] = [:]
        out.pageBlanks = unit.pageBlanks.map { blank in
            var updated = blank
            let idxOnPage = perPageCounts[blank.pageNumber, default: 0]
            perPageCounts[blank.pageNumber] = idxOnPage + 1
            if let pData = pages[blank.pageNumber] {
                let pos = PDFBookExtractor.locateBlankPosition(
                    anchorQuote: blank.anchorQuote,
                    targetPhrase: blank.targetPhrase,
                    on: pData,
                    fallbackIndex: idxOnPage
                )
                updated.xPercent = pos.x
                updated.yPercent = pos.y
                updated.widthPercent = pos.w
            } else if let firstPage = fallbackRange.first, let pData = pages[firstPage] {
                updated.pageNumber = firstPage
                let pos = PDFBookExtractor.locateBlankPosition(
                    anchorQuote: blank.anchorQuote,
                    targetPhrase: blank.targetPhrase,
                    on: pData,
                    fallbackIndex: idxOnPage
                )
                updated.xPercent = pos.x
                updated.yPercent = pos.y
                updated.widthPercent = pos.w
            }
            return updated
        }
        return out
    }

    private func synthesizeUnitAudio(
        unit: LivebookUnit,
        unitIndex: Int,
        subject: SubjectKind,
        bookDir: URL
    ) async -> LivebookUnit {
        var out = unit
        let audioDir = bookDir.appendingPathComponent("audio", isDirectory: true)
        let preferred = SubjectAdapters.profile(for: subject).preferredSpeechLang

        struct CueJob: Sendable {
            let sIdx: Int
            let cIdx: Int
            let text: String
            let lang: String
            let relPath: String
            let outURL: URL
        }
        var jobs: [CueJob] = []
        for (sIdx, sec) in out.sections.enumerated() {
            for (cIdx, cue) in sec.cues.enumerated() {
                let rel = "audio/u\(unitIndex)-s\(sIdx)-c\(cIdx).m4a"
                let lang = SpeechSynthesizer.detectLanguage(for: cue.text, preferred: preferred)
                jobs.append(CueJob(sIdx: sIdx, cIdx: cIdx, text: cue.text, lang: lang, relPath: rel, outURL: audioDir.appendingPathComponent("u\(unitIndex)-s\(sIdx)-c\(cIdx).m4a")))
            }
        }

        var durations: [String: Double] = [:]
        await withTaskGroup(of: (String, Double).self) { group in
            var iter = jobs.makeIterator()
            for _ in 0..<4 {
                if let job = iter.next() {
                    group.addTask {
                        let dur = (try? await SpeechSynthesizer.synthesizeLine(text: job.text, lang: job.lang, outputURL: job.outURL)) ?? 3.0
                        return (job.relPath, dur)
                    }
                }
            }
            while let (rel, dur) = await group.next() {
                durations[rel] = dur
                if let job = iter.next() {
                    group.addTask {
                        let d = (try? await SpeechSynthesizer.synthesizeLine(text: job.text, lang: job.lang, outputURL: job.outURL)) ?? 3.0
                        return (job.relPath, d)
                    }
                }
            }
        }

        var cursor = 0.4
        for sIdx in out.sections.indices {
            for cIdx in out.sections[sIdx].cues.indices {
                let rel = "audio/u\(unitIndex)-s\(sIdx)-c\(cIdx).m4a"
                let dur = durations[rel] ?? 3.0
                out.sections[sIdx].cues[cIdx].begin = cursor
                out.sections[sIdx].cues[cIdx].end = cursor + dur
                out.sections[sIdx].cues[cIdx].audioPath = FileManager.default.fileExists(atPath: bookDir.appendingPathComponent(rel).path) ? rel : nil
                cursor += dur + 0.35
            }
        }
        out.duration = max(4.0, cursor + 0.5)

        // Synthesize key concepts audio
        await withTaskGroup(of: (Int, String?).self) { group in
            for (idx, kc) in out.keyConcepts.enumerated() {
                group.addTask {
                    let rel = "audio/u\(unitIndex)-kc\(idx).m4a"
                    let dest = bookDir.appendingPathComponent(rel)
                    let lang = SpeechSynthesizer.detectLanguage(for: kc.term, preferred: preferred)
                    let _ = try? await SpeechSynthesizer.synthesizeLine(text: kc.term, lang: lang, outputURL: dest)
                    let exists = FileManager.default.fileExists(atPath: dest.path)
                    return (idx, exists ? rel : nil)
                }
            }
            for await (idx, rel) in group {
                out.keyConcepts[idx].audioPath = rel
            }
        }
        return out
    }

    // MARK: - Helpers

    private func str(_ value: Any?, fallback: String) -> String {
        guard let s = value as? String else { return fallback }
        let trimmed = s.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? fallback : trimmed
    }

    private func intVal(_ value: Any?, fallback: Int) -> Int {
        if let n = value as? NSNumber { return n.intValue }
        if let s = value as? String, let i = Int(s.trimmingCharacters(in: .whitespaces)) { return i }
        return fallback
    }

    private func dblVal(_ value: Any?, fallback: Double) -> Double {
        if let n = value as? NSNumber { return n.doubleValue }
        if let s = value as? String, let d = Double(s.trimmingCharacters(in: .whitespaces)) { return d }
        return fallback
    }

    private func vec3(_ value: Any?, fallback: [Double]) -> [Double] {
        guard let arr = value as? [Any], arr.count >= 3 else { return fallback }
        return (0..<3).map { dblVal(arr[$0], fallback: fallback[$0]) }
    }
}
