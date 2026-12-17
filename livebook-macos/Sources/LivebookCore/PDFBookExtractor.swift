import AppKit
import CryptoKit
import Foundation
import NaturalLanguage
import PDFKit
import Vision

public struct PDFInspection: Codable, Sendable {
    public var fileName: String
    public var sha256: String
    public var pageCount: Int
    public var detectedSubject: SubjectKind
    public var suggestedTitle: String
    public var toc: [TOCItem]
    public var samplePages: [Int: String]

    public init(
        fileName: String,
        sha256: String,
        pageCount: Int,
        detectedSubject: SubjectKind,
        suggestedTitle: String,
        toc: [TOCItem],
        samplePages: [Int: String]
    ) {
        self.fileName = fileName
        self.sha256 = sha256
        self.pageCount = pageCount
        self.detectedSubject = detectedSubject
        self.suggestedTitle = suggestedTitle
        self.toc = toc
        self.samplePages = samplePages
    }
}

public enum PDFExtractorError: LocalizedError {
    case unreadable(String)
    case encrypted
    case empty

    public var errorDescription: String? {
        switch self {
        case .unreadable(let msg): return "无法读取 PDF：\(msg)"
        case .encrypted: return "该 PDF 受密码保护，请先解除密码后再导入"
        case .empty: return "该 PDF 不包含任何页面"
        }
    }
}

public enum PDFBookExtractor {
    public static func sha256Hex(of url: URL) throws -> String {
        let handle = try FileHandle(forReadingFrom: url)
        defer { try? handle.close() }
        var hasher = SHA256()
        while true {
            let chunk = try handle.read(upToCount: 1024 * 1024) ?? Data()
            if chunk.isEmpty { break }
            hasher.update(data: chunk)
        }
        return hasher.finalize().map { String(format: "%02x", $0) }.joined()
    }

    public static func openDocument(at url: URL) throws -> PDFDocument {
        guard let doc = PDFDocument(url: url) else {
            throw PDFExtractorError.unreadable(url.lastPathComponent)
        }
        if doc.isLocked {
            throw PDFExtractorError.encrypted
        }
        if doc.pageCount <= 0 {
            throw PDFExtractorError.empty
        }
        return doc
    }

    public static func inspect(url: URL) throws -> PDFInspection {
        let doc = try openDocument(at: url)
        let sha = try sha256Hex(of: url)
        let count = doc.pageCount
        var samples: [Int: String] = [:]
        var combinedText = ""
        let sampleLimit = min(count, 16)
        for idx in 0..<sampleLimit {
            if let page = doc.page(at: idx) {
                let raw = (page.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                let text: String
                if raw.count >= 8 {
                    text = raw
                } else if idx < 8 {
                    text = (try? ocrPlainText(page: page)) ?? raw
                } else {
                    text = raw
                }
                samples[idx + 1] = text
                combinedText += "\n" + text
            }
        }
        let fileTitle = url.deletingPathExtension().lastPathComponent
        let subject = SubjectAdapters.detectSubject(from: fileTitle, sampleText: combinedText)
        let toc = extractTOC(doc: doc, samples: samples)
        return PDFInspection(
            fileName: url.lastPathComponent,
            sha256: sha,
            pageCount: count,
            detectedSubject: subject,
            suggestedTitle: fileTitle,
            toc: toc,
            samplePages: samples
        )
    }

    public static func extractTOC(doc: PDFDocument, samples: [Int: String] = [:]) -> [TOCItem] {
        let total = doc.pageCount
        var rawItems: [(title: String, page: Int, level: Int)] = []
        if let root = doc.outlineRoot {
            func walk(_ node: PDFOutline, level: Int) {
                guard rawItems.count < 48 else { return }
                for i in 0..<node.numberOfChildren {
                    guard let child = node.child(at: i) else { continue }
                    let label = (child.label ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                    if !label.isEmpty, let destPage = child.destination?.page {
                        let pIdx = doc.index(for: destPage)
                        if pIdx >= 0 && pIdx < total {
                            rawItems.append((label, pIdx + 1, level))
                        }
                    }
                    if level < 2 {
                        walk(child, level: level + 1)
                    }
                }
            }
            walk(root, level: 1)
        }

        // Filter duplicates and sort by page
        var dedup: [(title: String, page: Int, level: Int)] = []
        var seenKeys = Set<String>()
        for item in rawItems.sorted(by: { $0.page < $1.page }) {
            let key = "\(item.page):\(item.title)"
            if !seenKeys.contains(key) {
                seenKeys.insert(key)
                dedup.append(item)
            }
        }
        // Prefer top-level units if there are many sub-items
        let level1 = dedup.filter { $0.level == 1 }
        let chosen = level1.count >= 2 ? level1 : dedup
        if chosen.count >= 2 {
            var items: [TOCItem] = []
            for (idx, item) in chosen.enumerated() {
                let nextStart = idx + 1 < chosen.count ? chosen[idx + 1].page : total + 1
                let endPage = max(item.page, min(total, nextStart - 1))
                items.append(TOCItem(id: "u\(idx + 1)", title: item.title, startPage: item.page, endPage: endPage, level: item.level))
            }
            return items
        }

        // Fallback: parse TOC lines from early pages
        let headingPattern = try? NSRegularExpression(
            pattern: #"^(第[一二三四五六七八九十百\d]+[单元章课讲节篇].*|(?:Starter|Unit|Module|Chapter|Lesson)\s+\d+.*)$"#,
            options: [.caseInsensitive]
        )
        var heuristic: [(String, Int)] = []
        let scanLimit = min(total, 12)
        for p in 1...scanLimit {
            let txt = samples[p] ?? (doc.page(at: p - 1)?.string ?? "")
            for rawLine in txt.components(separatedBy: .newlines) {
                let line = rawLine.trimmingCharacters(in: .whitespacesAndNewlines)
                guard line.count >= 3 && line.count <= 48 else { continue }
                let ns = line as NSString
                if headingPattern?.firstMatch(in: line, range: NSRange(location: 0, length: ns.length)) != nil {
                    // Check trailing page number if inside a TOC page
                    let trailingNumRegex = try? NSRegularExpression(pattern: #"(?:[\s.\-·…]+)(\d{1,4})$"#)
                    let numMatches: Int?
                    if let m = trailingNumRegex?.firstMatch(in: line, range: NSRange(location: 0, length: ns.length)),
                       m.numberOfRanges > 1 {
                        numMatches = Int(ns.substring(with: m.range(at: 1)))
                    } else {
                        numMatches = nil
                    }
                    if let target = numMatches, target >= 1 && target <= total {
                        heuristic.append((line, target))
                    } else if heuristic.last?.1 != p {
                        heuristic.append((line, p))
                    }
                }
            }
        }
        if heuristic.count >= 2 {
            var clean: [(String, Int)] = []
            var lastP = 0
            for (title, page) in heuristic.sorted(by: { $0.1 < $1.1 }) where page > lastP {
                clean.append((title, page))
                lastP = page
            }
            if clean.count >= 2 {
                return clean.enumerated().map { idx, entry in
                    let endP = idx + 1 < clean.count ? max(entry.1, clean[idx + 1].1 - 1) : total
                    return TOCItem(id: "u\(idx + 1)", title: entry.0, startPage: entry.1, endPage: endP)
                }
            }
        }

        // Final fallback: chunk textbook into manageable 6-10 page units
        let chunkSize = total <= 12 ? max(1, total) : 8
        var fallback: [TOCItem] = []
        var start = 1
        var idx = 1
        while start <= total {
            let end = min(total, start + chunkSize - 1)
            let title = total <= 12 ? "全本精讲（第 \(start)–\(end) 页）" : "第 \(idx) 部分（P.\(start)–\(end)）"
            fallback.append(TOCItem(id: "u\(idx)", title: title, startPage: start, endPage: end))
            start = end + 1
            idx += 1
        }
        return fallback
    }

    public static func renderPageImage(page: PDFPage, maxDimension: CGFloat = 1400) -> Data? {
        let bounds = page.bounds(for: .cropBox)
        guard bounds.width > 0 && bounds.height > 0 else { return nil }
        let rotation = ((page.rotation % 360) + 360) % 360
        let effectiveSize = (rotation == 90 || rotation == 270)
            ? CGSize(width: bounds.height, height: bounds.width)
            : bounds.size
        let scale = min(maxDimension / max(effectiveSize.width, effectiveSize.height), 2.5)
        let pixelW = max(1, Int((effectiveSize.width * scale).rounded()))
        let pixelH = max(1, Int((effectiveSize.height * scale).rounded()))

        guard let rep = NSBitmapImageRep(
            bitmapDataPlanes: nil,
            pixelsWide: pixelW,
            pixelsHigh: pixelH,
            bitsPerSample: 8,
            samplesPerPixel: 4,
            hasAlpha: true,
            isPlanar: false,
            colorSpaceName: .deviceRGB,
            bytesPerRow: 0,
            bitsPerPixel: 0
        ) else { return nil }

        guard let ctx = NSGraphicsContext(bitmapImageRep: rep) else { return nil }
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = ctx
        let cg = ctx.cgContext
        cg.setFillColor(NSColor.white.cgColor)
        cg.fill(CGRect(x: 0, y: 0, width: pixelW, height: pixelH))
        cg.scaleBy(x: CGFloat(pixelW) / effectiveSize.width, y: CGFloat(pixelH) / effectiveSize.height)
        if let cgPage = page.pageRef {
            let destination = CGRect(origin: .zero, size: effectiveSize)
            let transform = cgPage.getDrawingTransform(
                .cropBox,
                rect: destination,
                rotate: 0,
                preserveAspectRatio: true
            )
            cg.concatenate(transform)
            cg.drawPDFPage(cgPage)
        } else {
            page.draw(with: .cropBox, to: cg)
        }
        NSGraphicsContext.restoreGraphicsState()
        return rep.representation(using: .jpeg, properties: [.compressionFactor: 0.84])
    }

    public static func extractPageData(doc: PDFDocument, pageNumber: Int, writeImageTo imageURL: URL? = nil) throws -> PDFPageData {
        guard pageNumber >= 1 && pageNumber <= doc.pageCount, let page = doc.page(at: pageNumber - 1) else {
            throw PDFExtractorError.unreadable("页码 \(pageNumber) 超出范围")
        }
        let bounds = page.bounds(for: .cropBox)
        let rotation = ((page.rotation % 360) + 360) % 360
        let effW = (rotation == 90 || rotation == 270) ? bounds.height : bounds.width
        let effH = (rotation == 90 || rotation == 270) ? bounds.width : bounds.height
        let ratio = effH > 0 ? Double(effW / effH) : 0.71

        if let imageURL {
            if !FileManager.default.fileExists(atPath: imageURL.path), let jpeg = renderPageImage(page: page) {
                try FileManager.default.createDirectory(at: imageURL.deletingLastPathComponent(), withIntermediateDirectories: true)
                try jpeg.write(to: imageURL, options: .atomic)
            }
        }

        let rawText = (page.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if rawText.count >= 8 {
            let lines = extractSelectableLines(page: page, bounds: bounds)
            if !lines.isEmpty {
                let plain = lines.map { $0.map(\.text).joined(separator: " ") }.joined(separator: "\n")
                return PDFPageData(pageNumber: pageNumber, ratio: ratio, usedOCR: false, plainText: plain, lines: lines)
            }
        }

        // Vision OCR fallback for scanned textbooks or vector-outlined pages
        let ocrLines = try extractOCRLines(page: page)
        let plain = ocrLines.map { $0.map(\.text).joined(separator: " ") }.joined(separator: "\n")
        return PDFPageData(pageNumber: pageNumber, ratio: ratio, usedOCR: true, plainText: plain, lines: ocrLines)
    }

    private static func extractSelectableLines(page: PDFPage, bounds: CGRect) -> [[PDFToken]] {
        guard let full = page.selection(for: bounds), bounds.width > 0, bounds.height > 0 else { return [] }
        let lineSelections = full.selectionsByLine()
        var out: [[PDFToken]] = []
        let pageText = (page.string ?? "") as NSString
        for sel in lineSelections {
            guard let lineStr = sel.string?.trimmingCharacters(in: .whitespacesAndNewlines), !lineStr.isEmpty else { continue }
            let range = sel.range(at: 0, on: page)
            if range.location != NSNotFound && range.length > 0 && range.location + range.length <= pageText.length {
                let tokens = tokenizeLineWithBounds(lineStr: pageText.substring(with: range), baseLocation: range.location, page: page, bounds: bounds)
                if !tokens.isEmpty {
                    out.append(tokens)
                    continue
                }
            }
            // Fallback: use whole line selection box
            let b = sel.bounds(for: page)
            let nx = max(0, min(1, Double((b.minX - bounds.minX) / bounds.width)))
            let ny = max(0, min(1, Double((bounds.maxY - b.maxY) / bounds.height)))
            let nw = max(0.01, min(1 - nx, Double(b.width / bounds.width)))
            let nh = max(0.01, min(1 - ny, Double(b.height / bounds.height)))
            out.append([PDFToken(text: lineStr, x: nx, y: ny, w: nw, h: nh)])
        }
        return out
    }

    private static func tokenizeLineWithBounds(lineStr: String, baseLocation: Int, page: PDFPage, bounds: CGRect) -> [PDFToken] {
        let tokenizer = NLTokenizer(unit: .word)
        tokenizer.string = lineStr
        var ranges: [Range<String.Index>] = []
        tokenizer.enumerateTokens(in: lineStr.startIndex..<lineStr.endIndex) { r, _ in
            let sub = lineStr[r].trimmingCharacters(in: .whitespacesAndNewlines)
            if !sub.isEmpty { ranges.append(r) }
            return true
        }
        if ranges.isEmpty {
            return []
        }
        var tokens: [PDFToken] = []
        for r in ranges {
            let nsRange = NSRange(r, in: lineStr)
            let startIdx = baseLocation + nsRange.location
            let endIdx = startIdx + nsRange.length - 1
            var unionRect = CGRect.null
            for idx in startIdx...endIdx {
                let charRect = page.characterBounds(at: idx)
                if !charRect.isNull && !charRect.isEmpty && charRect.width < bounds.width && charRect.height < bounds.height {
                    unionRect = unionRect.isNull ? charRect : unionRect.union(charRect)
                }
            }
            if unionRect.isNull || unionRect.isEmpty { continue }
            let nx = max(0, min(1, Double((unionRect.minX - bounds.minX) / bounds.width)))
            let ny = max(0, min(1, Double((bounds.maxY - unionRect.maxY) / bounds.height)))
            let nw = max(0.008, min(1 - nx, Double(unionRect.width / bounds.width)))
            let nh = max(0.012, min(1 - ny, Double(unionRect.height / bounds.height)))
            let tokenText = String(lineStr[r]).trimmingCharacters(in: .whitespacesAndNewlines)
            if !tokenText.isEmpty {
                tokens.append(PDFToken(text: tokenText, x: nx, y: ny, w: nw, h: nh))
            }
        }
        return tokens
    }

    private static func ocrPlainText(page: PDFPage) throws -> String {
        let lines = try extractOCRLines(page: page)
        return lines.map { $0.map(\.text).joined(separator: " ") }.joined(separator: "\n")
    }

    private static func extractOCRLines(page: PDFPage) throws -> [[PDFToken]] {
        guard let jpegData = renderPageImage(page: page, maxDimension: 1800),
              let src = CGImageSourceCreateWithData(jpegData as CFData, nil),
              let cgImage = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
            return []
        }
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.usesLanguageCorrection = true
        request.recognitionLanguages = ["zh-Hans", "en-US"]
        let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
        try handler.perform([request])
        guard let observations = request.results else { return [] }

        let sorted = observations.sorted { a, b in
            if abs(a.boundingBox.midY - b.boundingBox.midY) > 0.015 {
                return a.boundingBox.midY > b.boundingBox.midY
            }
            return a.boundingBox.minX < b.boundingBox.minX
        }

        var lines: [[PDFToken]] = []
        for obs in sorted {
            guard let candidate = obs.topCandidates(1).first else { continue }
            let text = candidate.string.trimmingCharacters(in: .whitespacesAndNewlines)
            if text.isEmpty { continue }
            let tokenizer = NLTokenizer(unit: .word)
            tokenizer.string = text
            var tokens: [PDFToken] = []
            tokenizer.enumerateTokens(in: text.startIndex..<text.endIndex) { r, _ in
                let tokenText = String(text[r]).trimmingCharacters(in: .whitespacesAndNewlines)
                guard !tokenText.isEmpty else { return true }
                let box = (try? candidate.boundingBox(for: r)?.boundingBox) ?? obs.boundingBox
                let x = max(0, min(1, Double(box.minX)))
                let y = max(0, min(1, Double(1.0 - box.maxY)))
                let w = max(0.01, min(1 - x, Double(box.width)))
                let h = max(0.012, min(1 - y, Double(box.height)))
                tokens.append(PDFToken(text: tokenText, x: x, y: y, w: w, h: h))
                return true
            }
            if tokens.isEmpty {
                let b = obs.boundingBox
                tokens.append(PDFToken(text: text, x: Double(b.minX), y: Double(1.0 - b.maxY), w: Double(b.width), h: Double(b.height)))
            }
            lines.append(tokens)
        }
        return lines
    }

    /// Locate an anchor quote or target phrase on extracted page lines and return normalized percentages [x, y, w].
    public static func locateBlankPosition(
        anchorQuote: String,
        targetPhrase: String,
        on page: PDFPageData,
        fallbackIndex: Int
    ) -> (x: Double, y: Double, w: Double) {
        let norm: (String) -> String = { s in
            s.lowercased()
                .replacingOccurrences(of: #"[_\s\p{P}\p{S}]+"#, with: "", options: .regularExpression)
        }
        let targetNorm = norm(targetPhrase)
        let quoteNorm = norm(anchorQuote)

        // 1. Try direct target phrase match inside a line
        if !targetNorm.isEmpty {
            for line in page.lines {
                let joined = norm(line.map(\.text).joined())
                if joined.contains(targetNorm) {
                    // Find matching token span
                    for i in line.indices {
                        var acc = ""
                        var rectX = line[i].x
                        var rectY = line[i].y
                        var rectMaxX = line[i].x + line[i].w
                        for j in i..<line.count {
                            acc += norm(line[j].text)
                            rectX = min(rectX, line[j].x)
                            rectY = min(rectY, line[j].y)
                            rectMaxX = max(rectMaxX, line[j].x + line[j].w)
                            if acc.contains(targetNorm) {
                                let wPct = max(8.5, min(28.0, (rectMaxX - rectX) * 100.0 + 1.5))
                                return (max(4.0, min(88.0, rectX * 100.0)), max(6.0, min(92.0, rectY * 100.0)), wPct)
                            }
                        }
                    }
                }
            }
        }

        // 2. Try matching a slice of anchorQuote (e.g. a blank line "____" or key prefix words)
        if quoteNorm.count >= 4 {
            let prefix = String(quoteNorm.prefix(min(10, quoteNorm.count)))
            for line in page.lines {
                let joined = norm(line.map(\.text).joined())
                if joined.contains(prefix), let anchorTok = line.last ?? line.first {
                    let xPct = max(8.0, min(72.0, (anchorTok.x + anchorTok.w * 0.35) * 100.0))
                    let yPct = max(8.0, min(90.0, anchorTok.y * 100.0))
                    return (xPct, yPct, 14.0)
                }
            }
        }

        // 3. Clean staggered fallback placement so unanchored blanks stay visible and non-overlapping
        let row = fallbackIndex % 6
        let col = fallbackIndex / 6
        return (12.0 + Double(col) * 38.0, 22.0 + Double(row) * 11.0, 18.0)
    }
}
