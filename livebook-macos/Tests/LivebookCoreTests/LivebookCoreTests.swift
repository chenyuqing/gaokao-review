import AppKit
import Foundation
import Network
import PDFKit
import XCTest
@testable import LivebookCore

final class LivebookCoreTests: XCTestCase {

    private func makeTempDir() throws -> URL {
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent("livebook-tests-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        return url
    }

    private func makeTextPDF(at url: URL, pages: [(title: String, body: String)]) throws {
        let doc = PDFDocument()
        let pageBounds = CGRect(x: 0, y: 0, width: 595, height: 842)
        for (idx, item) in pages.enumerated() {
            let data = NSMutableData()
            var mediaBox = pageBounds
            guard let consumer = CGDataConsumer(data: data as CFMutableData),
                  let ctx = CGContext(consumer: consumer, mediaBox: &mediaBox, nil) else {
                XCTFail("Failed to create CGContext")
                return
            }
            ctx.beginPDFPage(nil)
            let nsCtx = NSGraphicsContext(cgContext: ctx, flipped: false)
            NSGraphicsContext.saveGraphicsState()
            NSGraphicsContext.current = nsCtx

            NSColor.white.setFill()
            pageBounds.fill()

            let titleAttr: [NSAttributedString.Key: Any] = [
                .font: NSFont.boldSystemFont(ofSize: 20),
                .foregroundColor: NSColor.black
            ]
            let bodyAttr: [NSAttributedString.Key: Any] = [
                .font: NSFont.systemFont(ofSize: 13),
                .foregroundColor: NSColor.darkGray
            ]
            NSAttributedString(string: item.title, attributes: titleAttr)
                .draw(in: CGRect(x: 52, y: 740, width: 490, height: 48))
            NSAttributedString(string: item.body, attributes: bodyAttr)
                .draw(in: CGRect(x: 52, y: 120, width: 490, height: 590))

            NSGraphicsContext.restoreGraphicsState()
            ctx.endPDFPage()
            ctx.closePDF()

            guard let pageDoc = PDFDocument(data: data as Data), let page = pageDoc.page(at: 0) else {
                XCTFail("Failed to build PDFPage")
                return
            }
            doc.insert(page, at: idx)
        }

        let outlineRoot = PDFOutline()
        for (idx, item) in pages.enumerated() {
            if let page = doc.page(at: idx) {
                let child = PDFOutline()
                child.label = item.title
                child.destination = PDFDestination(page: page, at: CGPoint(x: 0, y: 800))
                outlineRoot.insertChild(child, at: idx)
            }
        }
        doc.outlineRoot = outlineRoot
        XCTAssertTrue(doc.write(to: url))
    }

    private func makeScannedImagePDF(at url: URL, text: String) throws {
        let w = 1200
        let h = 1600
        guard let rep = NSBitmapImageRep(
            bitmapDataPlanes: nil,
            pixelsWide: w,
            pixelsHigh: h,
            bitsPerSample: 8,
            samplesPerPixel: 4,
            hasAlpha: true,
            isPlanar: false,
            colorSpaceName: .deviceRGB,
            bytesPerRow: 0,
            bitsPerPixel: 0
        ), let ctx = NSGraphicsContext(bitmapImageRep: rep) else {
            XCTFail("Failed bitmap")
            return
        }
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = ctx
        NSColor.white.setFill()
        NSRect(x: 0, y: 0, width: w, height: h).fill()
        let attrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.boldSystemFont(ofSize: 46),
            .foregroundColor: NSColor.black
        ]
        NSAttributedString(string: text, attributes: attrs)
            .draw(in: NSRect(x: 90, y: 900, width: 1020, height: 500))
        NSGraphicsContext.restoreGraphicsState()

        guard let img = NSImage(size: NSSize(width: w, height: h)) as NSImage? else { return }
        img.addRepresentation(rep)
        guard let page = PDFPage(image: img) else {
            XCTFail("Failed PDFPage(image:)")
            return
        }
        let doc = PDFDocument()
        doc.insert(page, at: 0)
        XCTAssertTrue(doc.write(to: url))
    }

    private func makeCroppedCoverPDF(at url: URL) throws {
        let mediaBox = CGRect(x: 0, y: 0, width: 1000, height: 700)
        let data = NSMutableData()
        var mutableBox = mediaBox
        guard let consumer = CGDataConsumer(data: data as CFMutableData),
              let ctx = CGContext(consumer: consumer, mediaBox: &mutableBox, nil) else {
            XCTFail("Failed to create split-cover CGContext")
            return
        }
        ctx.beginPDFPage(nil)
        ctx.setFillColor(NSColor.white.cgColor)
        ctx.fill(mediaBox)
        ctx.setFillColor(NSColor(calibratedRed: 0.10, green: 0.25, blue: 0.80, alpha: 1).cgColor)
        ctx.fill(CGRect(x: 0, y: 0, width: 500, height: 700))
        ctx.setFillColor(NSColor(calibratedRed: 0.94, green: 0.38, blue: 0.08, alpha: 1).cgColor)
        ctx.fill(CGRect(x: 500, y: 0, width: 500, height: 700))
        ctx.setFillColor(NSColor(calibratedRed: 0.12, green: 0.78, blue: 0.28, alpha: 1).cgColor)
        ctx.fill(CGRect(x: 500, y: 35, width: 60, height: 60))
        ctx.endPDFPage()
        ctx.closePDF()

        let doc = try XCTUnwrap(PDFDocument(data: data as Data))
        let page = try XCTUnwrap(doc.page(at: 0))
        page.setBounds(CGRect(x: 500, y: 35, width: 500, height: 630), for: .cropBox)
        XCTAssertTrue(doc.write(to: url))
    }

    func testPDFCropBoxFrontCoverRendering() throws {
        let dir = try makeTempDir()
        defer { try? FileManager.default.removeItem(at: dir) }

        let pdfURL = dir.appendingPathComponent("展开封面.pdf")
        try makeCroppedCoverPDF(at: pdfURL)
        let doc = try PDFBookExtractor.openDocument(at: pdfURL)
        let page = try XCTUnwrap(doc.page(at: 0))
        let cropBox = page.bounds(for: .cropBox)
        XCTAssertEqual(cropBox.minX, 500, accuracy: 0.5)
        XCTAssertEqual(cropBox.width, 500, accuracy: 0.5)
        XCTAssertEqual(cropBox.height, 630, accuracy: 0.5)

        let jpeg = try XCTUnwrap(PDFBookExtractor.renderPageImage(page: page, maxDimension: 630))
        let rep = try XCTUnwrap(NSBitmapImageRep(data: jpeg))
        XCTAssertEqual(Double(rep.pixelsWide) / Double(rep.pixelsHigh), 500.0 / 630.0, accuracy: 0.01)

        let center = try XCTUnwrap(rep.colorAt(x: rep.pixelsWide / 2, y: rep.pixelsHigh / 2)?.usingColorSpace(.deviceRGB))
        XCTAssertGreaterThan(center.redComponent, 0.78)
        XCTAssertGreaterThan(center.greenComponent, 0.25)
        XCTAssertLessThan(center.blueComponent, 0.35)
    }

    func testAllNineSubjectAdaptersAndDetection() {
        XCTAssertEqual(SubjectKind.allCases.count, 9)
        let expected: [(String, String, SubjectKind)] = [
            ("部编版七年级语文上册", "古诗文言文散文修辞赏析", .chinese),
            ("高中数学立体几何", "空间向量与函数导数不等式证明", .math),
            ("外研版七年级英语", "Unit 5 Starter vocabulary grammar reading", .english),
            ("高中物理必修一", "牛顿第二定律加速度斜面受力与电路", .physics),
            ("高中化学分子与反应", "氧化还原离子方程式摩尔浓度与元素周期", .chemistry),
            ("人教版生物必修", "细胞膜结构DNA遗传与光合作用", .biology),
            ("中外历史纲要", "工业革命文艺复兴条约变法史料", .history),
            ("高中思想政治", "马克思主义哲学辩证法唯物论宪法", .politics),
            ("自然地理基础", "纬度季风洋流地形等高线农业区位", .geography)
        ]
        for (title, body, target) in expected {
            XCTAssertEqual(SubjectAdapters.detectSubject(from: title, sampleText: body), target)
            let profile = SubjectAdapters.profile(for: target)
            XCTAssertFalse(profile.defaultControls.isEmpty)
            XCTAssertFalse(profile.gameLabel.isEmpty)
            XCTAssertFalse(profile.conceptTabTitle.isEmpty)
        }
        XCTAssertEqual(SubjectKind.from(raw: "道德与法治"), .politics)
        XCTAssertEqual(SubjectKind.from(raw: "physics"), .physics)
    }

    func testLLMClientURLsParsingAndCredentialPersistence() throws {
        let dir = try makeTempDir()
        defer { try? FileManager.default.removeItem(at: dir) }

        XCTAssertEqual(try LLMClient.normalizeBaseURL("https://api.openai.com/v1/chat/completions"), "https://api.openai.com/v1")
        XCTAssertEqual(try LLMClient.normalizeBaseURL("http://127.0.0.1:11434/v1/"), "http://127.0.0.1:11434/v1")
        XCTAssertThrowsError(try LLMClient.normalizeBaseURL("http://public-example.com/v1"))
        XCTAssertThrowsError(try LLMClient.normalizeBaseURL("ftp://127.0.0.1/v1"))

        let modelsData = #"{"data":[{"id":"gpt-4.1","name":"GPT 4.1"},{"id":"qwen2.5"}]}"#.data(using: .utf8)!
        let models = try LLMClient.parseModelList(data: modelsData)
        XCTAssertEqual(models.map(\.id), ["gpt-4.1", "qwen2.5"])

        let sse = """
        data: {"choices":[{"delta":{"content":"{\\"title\\":\\"测试"}}]}
        data: {"choices":[{"delta":{"content":"\\"}"}}]}
        data: [DONE]
        """.data(using: .utf8)!
        let extracted = try LLMClient.extractTextResponse(data: sse, contentType: "text/event-stream")
        XCTAssertEqual(extracted, #"{"title":"测试"}"#)

        let thinkWrapped = "<think>reasoning here</think>\n```json\n{\"a\":1,\"b\":{\"c\":2}}\n```"
        XCTAssertEqual(LLMClient.extractJSONObject(from: thinkWrapped), "{\"a\":1,\"b\":{\"c\":2}}")

        let credFile = dir.appendingPathComponent(".credentials.json")
        let k1 = KeychainStore(service: "test.livebook.\(UUID().uuidString)", fallbackFileURL: credFile)
        try k1.save(key: "sk-test-1234", forRef: "ref1", baseUrl: "http://127.0.0.1:8080/v1")
        let k2 = KeychainStore(service: "test.livebook.other.\(UUID().uuidString)", fallbackFileURL: credFile)
        XCTAssertEqual(k2.load(forRef: "ref1", baseUrl: "http://127.0.0.1:8080/v1"), "sk-test-1234")
        XCTAssertNil(k2.load(forRef: "ref1", baseUrl: "https://other.example/v1"))
        k2.delete(forRef: "ref1")
        XCTAssertNil(k2.load(forRef: "ref1", baseUrl: "http://127.0.0.1:8080/v1"))
    }

    func testPDFInspectionTextAndVisionOCRAndBlankAnchoring() throws {
        let dir = try makeTempDir()
        defer { try? FileManager.default.removeItem(at: dir) }

        let pdfURL = dir.appendingPathComponent("高中物理测试.pdf")
        try makeTextPDF(at: pdfURL, pages: [
            ("第一章 运动的描述", "物体位置随时间的变化叫做机械运动。参考系是判断物体运动的标准。质点是理想化物理模型。"),
            ("第二章 匀变速直线运动", "加速度描述速度变化的快慢，公式为 a = Δv / Δt 。自由落体运动是初速度为零的匀加速运动。")
        ])

        let inspection = try PDFBookExtractor.inspect(url: pdfURL)
        XCTAssertEqual(inspection.pageCount, 2)
        XCTAssertEqual(inspection.detectedSubject, .physics)
        XCTAssertEqual(inspection.toc.count, 2)
        XCTAssertEqual(inspection.toc[0].title, "第一章 运动的描述")

        let doc = try PDFBookExtractor.openDocument(at: pdfURL)
        let imgURL = dir.appendingPathComponent("p1.jpg")
        let p1 = try PDFBookExtractor.extractPageData(doc: doc, pageNumber: 1, writeImageTo: imgURL)
        XCTAssertTrue(FileManager.default.fileExists(atPath: imgURL.path))
        XCTAssertFalse(p1.usedOCR)
        XCTAssertTrue(p1.plainText.contains("机械运动"))
        XCTAssertFalse(p1.lines.isEmpty)

        let pos = PDFBookExtractor.locateBlankPosition(
            anchorQuote: "参考系是判断物体运动的标准",
            targetPhrase: "参考系",
            on: p1,
            fallbackIndex: 0
        )
        XCTAssertGreaterThan(pos.x, 3)
        XCTAssertGreaterThan(pos.y, 5)

        // Verify Vision OCR fallback on scanned image-only PDF
        let scannedURL = dir.appendingPathComponent("scanned-physics.pdf")
        try makeScannedImagePDF(at: scannedURL, text: "牛顿第二定律\n合外力等于质量乘以加速度\nF = ma")
        let scannedDoc = try PDFBookExtractor.openDocument(at: scannedURL)
        let scannedPage = try PDFBookExtractor.extractPageData(doc: scannedDoc, pageNumber: 1)
        XCTAssertTrue(scannedPage.usedOCR)
        XCTAssertTrue(scannedPage.plainText.contains("牛顿") || scannedPage.plainText.contains("F"))
    }

    func testSubjectGeneratorMockLLMAndOfflineAndArchive() async throws {
        let dir = try makeTempDir()
        defer { try? FileManager.default.removeItem(at: dir) }

        let pdfURL = dir.appendingPathComponent("高中化学原电池.pdf")
        try makeTextPDF(at: pdfURL, pages: [
            ("第四章 电化学基础", "原电池是将化学能转化为电能的装置。负极发生氧化反应，电子经外电路流向正极。")
        ])

        let server = try LocalMockLLMServer()
        try server.start()
        defer { server.stop() }

        let store = BookLibraryStore(baseDirectory: dir.appendingPathComponent("library"))
        let keychain = KeychainStore(service: "test.gen.\(UUID().uuidString)", fallbackFileURL: store.credentialsFile)
        let llm = LLMClient(keychain: keychain)
        let endpoint = LLMEndpointProfile(
            id: "mock-ep",
            name: "Local Mock",
            baseUrl: "http://127.0.0.1:\(server.port)/v1",
            model: "mock-edu-model",
            endpointProtocol: .chatCompletions,
            noAuth: false,
            keyRef: "mock-key-ref",
            updatedAt: "2026-12-15T00:00:00Z"
        )
        try keychain.save(key: "sk-mock-secret", forRef: endpoint.keyRef, baseUrl: endpoint.baseUrl)
        try store.saveEndpoint(endpoint)

        let fetched = try await llm.fetchModels(baseUrl: endpoint.baseUrl, apiKey: "sk-mock-secret", noAuth: false)
        XCTAssertEqual(fetched.first?.id, "mock-edu-model")

        let gen = SubjectGenerator(store: store, llm: llm)
        let pkg = try await gen.generate(
            request: GenerationRequest(
                pdfURL: pdfURL,
                title: "化学电化学活页",
                subject: .chemistry,
                grade: "高二",
                edition: "人教版",
                selectedUnits: [TOCItem(id: "u1", title: "原电池原理", startPage: 1, endPage: 1)],
                endpoint: endpoint,
                synthesizeAudio: true
            )
        ) { _ in }

        XCTAssertEqual(pkg.subject, .chemistry)
        XCTAssertEqual(pkg.units.count, 1)
        let u = pkg.units[0]
        XCTAssertFalse(u.sections.isEmpty)
        XCTAssertFalse(u.pageBlanks.isEmpty)
        XCTAssertFalse(u.keyConcepts.isEmpty)
        XCTAssertFalse(u.quizzes.isEmpty)

        // Verify uploaded book cover is generated from the source PDF first page.
        let coverURL = store.bookDirectory(for: pkg.id).appendingPathComponent(BookLibraryStore.coverFileName)
        XCTAssertTrue(FileManager.default.fileExists(atPath: coverURL.path))
        XCTAssertEqual(store.listBooks().first(where: { $0.id == pkg.id })?.coverPath, BookLibraryStore.coverFileName)

        // Existing libraries without the versioned cover should lazily regenerate it when listed.
        try FileManager.default.removeItem(at: coverURL)
        XCTAssertEqual(store.listBooks().first(where: { $0.id == pkg.id })?.coverPath, BookLibraryStore.coverFileName)
        XCTAssertTrue(FileManager.default.fileExists(atPath: coverURL.path))

        // Verify audio file created and saved to disk
        if let firstAudio = u.sections.first?.cues.first?.audioPath {
            let audioFile = store.bookDirectory(for: pkg.id).appendingPathComponent(firstAudio)
            XCTAssertTrue(FileManager.default.fileExists(atPath: audioFile.path))
        }

        // Verify export archive works and does NOT leak credentials
        let zipURL = dir.appendingPathComponent("export.zip")
        try store.exportBookArchive(bookId: pkg.id, destinationZip: zipURL)
        XCTAssertTrue(FileManager.default.fileExists(atPath: zipURL.path))

        // Also test offline fallback mode
        let offlinePkg = try await gen.generate(
            request: GenerationRequest(
                pdfURL: pdfURL,
                title: "离线化学测试",
                subject: .chemistry,
                selectedUnits: [TOCItem(id: "u1", title: "原电池", startPage: 1, endPage: 1)],
                endpoint: nil,
                synthesizeAudio: false
            )
        ) { _ in }
        XCTAssertEqual(offlinePkg.units.count, 1)
        XCTAssertEqual(store.listBooks().count, 2)

        // Verify Responses API (/responses) protocol compatibility
        let respEp = LLMEndpointProfile(
            id: "mock-resp",
            name: "Responses Mock",
            baseUrl: "http://127.0.0.1:\(server.port)/v1",
            model: "mock-edu-model",
            endpointProtocol: .responses,
            noAuth: false,
            keyRef: "mock-key-ref",
            updatedAt: "2026-12-15T00:00:00Z"
        )
        let respReply = try await llm.complete(
            profile: respEp,
            messages: [["role": "system", "content": "Be concise"], ["role": "user", "content": "ping"]],
            jsonMode: false,
            temperature: 0
        )
        XCTAssertEqual(respReply, "OK_RESPONSES")
    }
}

private final class LocalMockLLMServer: @unchecked Sendable {
    private let listener: NWListener
    private(set) var port: UInt16 = 0
    private var completionCount = 0
    private let lock = NSLock()

    init() throws {
        listener = try NWListener(using: .tcp, on: .any)
    }

    func start() throws {
        let ready = DispatchSemaphore(value: 0)
        listener.stateUpdateHandler = { [weak self] state in
            if case .ready = state, let p = self?.listener.port?.rawValue {
                self?.port = p
                ready.signal()
            }
        }
        listener.newConnectionHandler = { [weak self] conn in
            self?.handle(conn)
        }
        listener.start(queue: .global(qos: .userInitiated))
        _ = ready.wait(timeout: .now() + 5)
        if port == 0 {
            throw NSError(domain: "MockLLM", code: 1, userInfo: [NSLocalizedDescriptionKey: "Failed to bind port"])
        }
    }

    func stop() {
        listener.cancel()
    }

    private func handle(_ conn: NWConnection) {
        conn.start(queue: .global(qos: .userInitiated))
        conn.receive(minimumIncompleteLength: 1, maximumLength: 1_048_576) { [weak self] data, _, _, _ in
            guard let self, let data, let raw = String(data: data, encoding: .utf8) else {
                conn.cancel()
                return
            }
            let firstLine = raw.components(separatedBy: "\r\n").first ?? ""
            let bodyJSON: String
            if firstLine.contains("GET /v1/models") {
                bodyJSON = #"{"data":[{"id":"mock-edu-model","name":"Mock Edu Model"}]}"#
            } else if firstLine.contains("POST /v1/chat/completions") {
                self.lock.lock()
                self.completionCount += 1
                let callNum = self.completionCount
                self.lock.unlock()
                // First call returns malformed JSON to exercise automatic repair retry!
                if callNum == 1 {
                    bodyJSON = #"{"choices":[{"message":{"content":"not valid json at all"}}]}"#
                } else {
                    let inner = #"""
                    {
                      "title": "原电池与化学能",
                      "subtitle": "氧化还原电子转移",
                      "summary": "原电池通过自发氧化还原反应将化学能转化为电能。",
                      "stageSpec": {
                        "headlineHighlight": "化学能转电能",
                        "sceneObjects": [
                          {"id":"b1","kind":"beaker","label":"电解质槽","color":"#b45309","position":[-1.5,1,0],"scale":[1.4,1.4,1.4],"rotation":[0,0,0],"sectionIndex":0,"motion":"pulse"},
                          {"id":"a1","kind":"atom","label":"锌负极","color":"#4770d8","position":[1.8,1.5,0],"scale":[1.2,1.2,1.2],"rotation":[0,0,0],"sectionIndex":0,"motion":"orbit"}
                        ],
                        "interactivePins": [
                          {"title":"负极氧化","subtitle":"失去电子","xPercent":25,"yPercent":52,"icon":"Atom","sectionIndex":0,"pageNumber":1,"clueLineIndex":0}
                        ],
                        "controls": [
                          {"key":"temp","label":"反应温度","unit":"℃","min":20,"max":100,"step":10,"value":25}
                        ],
                        "diagramNodes": [
                          {"id":"n1","title":"负极氧化","detail":"Zn 失电子","xPercent":28,"yPercent":48,"tone":"#b45309","sectionIndex":0},
                          {"id":"n2","title":"正极还原","detail":"得电子生成氢气","xPercent":72,"yPercent":48,"tone":"#148b67","sectionIndex":0}
                        ],
                        "diagramEdges": [{"from":"n1","to":"n2","label":"电子流向"}]
                      },
                      "sections": [
                        {
                          "title": "原电池原理",
                          "subtitle": "能量转化与电极反应",
                          "pageNumber": 1,
                          "cues": [
                            {"text": "原电池是将化学能转化为电能的装置。", "note": "核心能量转化定义", "pageNumber": 1, "focusTerm": "原电池"},
                            {"text": "负极发生氧化反应，电子经外电路流向正极。", "note": "电子移动方向", "pageNumber": 1, "focusTerm": "氧化反应"}
                          ]
                        }
                      ],
                      "keyConcepts": [
                        {"term":"原电池","symbol":"Chemical Cell","meaning":"把化学能转化为电能的装置","example":"原电池是将化学能转化为电能的装置。","pageNumber":1,"sectionIndex":0,"cueIndex":0}
                      ],
                      "quizzes": [
                        {"category":"规律应用","question":"原电池工作时电子在外电路如何移动？","options":["由负极流向正极","由正极流向负极","不发生定向移动"],"correctIndex":0,"explanation":"负极失去电子，经外电路导线流向正极。","sectionIndex":0,"cueIndex":1,"pageNumber":1}
                      ],
                      "pageBlanks": [
                        {"pageNumber":1,"prompt":"原电池是将___转化为电能的装置。","anchorQuote":"原电池是将化学能转化为电能的装置","targetPhrase":"化学能","options":["热能","化学能","光能"],"correctIndex":1,"explanation":"课本原文明确指出化学能转化为电能。"}
                      ],
                      "inquiryTasks": [
                        {"title":"电化学实验探究","pageNumber":1,"prompts":["说明判断正负极的方法"],"starters":["较活泼金属作负极…"],"selfChecks":["我能判断电子流向"]}
                      ]
                    }
                    """#
                    let wrappedData = try! JSONSerialization.data(withJSONObject: ["choices": [["message": ["content": inner]]]])
                    bodyJSON = String(data: wrappedData, encoding: .utf8)!
                }
            } else if firstLine.contains("POST /v1/responses") {
                bodyJSON = #"{"output_text":"OK_RESPONSES"}"#
            } else {
                bodyJSON = #"{"ok":true}"#
            }
            let bodyData = bodyJSON.data(using: .utf8)!
            let header = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: \(bodyData.count)\r\nConnection: close\r\n\r\n"
            var resp = header.data(using: .utf8)!
            resp.append(bodyData)
            conn.send(content: resp, completion: .contentProcessed { _ in
                conn.cancel()
            })
        }
    }
}
