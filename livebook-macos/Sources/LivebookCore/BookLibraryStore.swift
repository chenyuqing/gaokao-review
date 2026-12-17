import Foundation
import PDFKit

public struct BookSummary: Codable, Sendable {
    public var id: String
    public var title: String
    public var subtitle: String
    public var subject: SubjectKind
    public var grade: String
    public var edition: String
    public var pageCount: Int
    public var unitCount: Int
    public var createdAt: String
    public var coverPath: String? = nil
}

public final class BookLibraryStore: @unchecked Sendable {
    public static let coverFileName = "cover-v2.jpg"

    public let rootDir: URL
    public let booksDir: URL
    public let endpointsFile: URL
    public let credentialsFile: URL
    private let fm = FileManager.default
    private let lock = NSLock()
    private let pageLock = NSLock()

    public init(baseDirectory: URL? = nil) {
        let root: URL
        if let baseDirectory {
            root = baseDirectory
        } else {
            let appSupport = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
            root = appSupport.appendingPathComponent("XiguaLivebook", isDirectory: true)
        }
        self.rootDir = root
        self.booksDir = root.appendingPathComponent("books", isDirectory: true)
        self.endpointsFile = root.appendingPathComponent("endpoints.json", isDirectory: false)
        self.credentialsFile = root.appendingPathComponent(".credentials.json", isDirectory: false)
        try? fm.createDirectory(at: booksDir, withIntermediateDirectories: true)
    }

    public func bookDirectory(for id: String) -> URL {
        let safe = id.replacingOccurrences(of: "[^A-Za-z0-9._-]", with: "_", options: .regularExpression)
        return booksDir.appendingPathComponent(safe, isDirectory: true)
    }

    public func saveBook(_ pkg: LivebookPackage, sourcePdfURL: URL? = nil) throws {
        let dir = bookDirectory(for: pkg.id)
        try fm.createDirectory(at: dir, withIntermediateDirectories: true)
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        let data = try encoder.encode(pkg)
        try data.write(to: dir.appendingPathComponent("manifest.json"), options: .atomic)

        if let sourcePdfURL {
            let destPdf = dir.appendingPathComponent("source.pdf")
            if sourcePdfURL.standardizedFileURL != destPdf.standardizedFileURL {
                if fm.fileExists(atPath: destPdf.path) {
                    try fm.removeItem(at: destPdf)
                }
                try fm.copyItem(at: sourcePdfURL, to: destPdf)
            }
        }
        _ = ensureCoverImage(bookId: pkg.id)
    }

    public func loadBook(id: String) throws -> LivebookPackage {
        let url = bookDirectory(for: id).appendingPathComponent("manifest.json")
        let data = try Data(contentsOf: url)
        return try JSONDecoder().decode(LivebookPackage.self, from: data)
    }

    public func listBooks() -> [BookSummary] {
        guard let entries = try? fm.contentsOfDirectory(at: booksDir, includingPropertiesForKeys: nil) else {
            return []
        }
        var out: [BookSummary] = []
        let decoder = JSONDecoder()
        for dir in entries {
            let manifest = dir.appendingPathComponent("manifest.json")
            guard let data = try? Data(contentsOf: manifest),
                  let pkg = try? decoder.decode(LivebookPackage.self, from: data) else {
                continue
            }
            out.append(BookSummary(
                id: pkg.id,
                title: pkg.title,
                subtitle: pkg.subtitle,
                subject: pkg.subject,
                grade: pkg.grade,
                edition: pkg.edition,
                pageCount: pkg.pageCount,
                unitCount: pkg.units.count,
                createdAt: pkg.createdAt,
                coverPath: ensureCoverImage(bookId: pkg.id)
            ))
        }
        return out.sorted { $0.createdAt > $1.createdAt }
    }

    public func ensureCoverImage(bookId: String) -> String? {
        let dir = bookDirectory(for: bookId)
        let coverURL = dir.appendingPathComponent(Self.coverFileName)
        if fm.fileExists(atPath: coverURL.path) {
            return Self.coverFileName
        }
        let pageOneURL = dir.appendingPathComponent("pages/p-001.jpg")
        let pdfURL = dir.appendingPathComponent("source.pdf")
        if fm.fileExists(atPath: pdfURL.path) {
            pageLock.lock()
            defer { pageLock.unlock() }
            if fm.fileExists(atPath: coverURL.path) {
                return Self.coverFileName
            }
            if let doc = try? PDFBookExtractor.openDocument(at: pdfURL),
               let firstPage = doc.page(at: 0),
               let jpeg = PDFBookExtractor.renderPageImage(page: firstPage, maxDimension: 1200),
               (try? jpeg.write(to: coverURL, options: .atomic)) != nil {
                return Self.coverFileName
            }
        }
        return fm.fileExists(atPath: pageOneURL.path) ? "pages/p-001.jpg" : nil
    }

    public func deleteBook(id: String) throws {
        let dir = bookDirectory(for: id)
        if fm.fileExists(atPath: dir.path) {
            try fm.removeItem(at: dir)
        }
    }

    public func ensurePageAssets(bookId: String, pageNumber: Int) throws -> PDFPageData {
        pageLock.lock()
        defer { pageLock.unlock() }
        let dir = bookDirectory(for: bookId)
        let pagesDir = dir.appendingPathComponent("pages", isDirectory: true)
        let tag = String(format: "p-%03d", pageNumber)
        let imgURL = pagesDir.appendingPathComponent("\(tag).jpg")
        let jsonURL = pagesDir.appendingPathComponent("\(tag).json")

        if fm.fileExists(atPath: imgURL.path),
           fm.fileExists(atPath: jsonURL.path),
           let data = try? Data(contentsOf: jsonURL),
           let cached = try? JSONDecoder().decode(PDFPageData.self, from: data) {
            return cached
        }

        let pdfURL = dir.appendingPathComponent("source.pdf")
        let doc = try PDFBookExtractor.openDocument(at: pdfURL)
        let pageData = try PDFBookExtractor.extractPageData(doc: doc, pageNumber: pageNumber, writeImageTo: imgURL)
        try fm.createDirectory(at: pagesDir, withIntermediateDirectories: true)
        let encoded = try JSONEncoder().encode(pageData)
        try encoded.write(to: jsonURL, options: .atomic)
        return pageData
    }

    public func exportBookArchive(bookId: String, destinationZip: URL) throws {
        let dir = bookDirectory(for: bookId)
        guard fm.fileExists(atPath: dir.path) else {
            throw PDFExtractorError.unreadable("未找到教材目录")
        }
        if fm.fileExists(atPath: destinationZip.path) {
            try fm.removeItem(at: destinationZip)
        }
        let proc = Process()
        proc.executableURL = URL(fileURLWithPath: "/usr/bin/ditto")
        proc.arguments = ["-c", "-k", "--sequesterRsrc", "--keepParent", dir.path, destinationZip.path]
        try proc.run()
        proc.waitUntilExit()
        if proc.terminationStatus != 0 {
            throw PDFExtractorError.unreadable("导出压缩包失败")
        }
    }

    // MARK: - Endpoints

    public func listEndpoints() -> [LLMEndpointProfile] {
        lock.lock()
        defer { lock.unlock() }
        guard let data = try? Data(contentsOf: endpointsFile),
              let items = try? JSONDecoder().decode([LLMEndpointProfile].self, from: data) else {
            return []
        }
        return items.sorted { $0.updatedAt > $1.updatedAt }
    }

    public func saveEndpoint(_ profile: LLMEndpointProfile) throws {
        lock.lock()
        defer { lock.unlock() }
        try fm.createDirectory(at: rootDir, withIntermediateDirectories: true)
        var items = (try? Data(contentsOf: endpointsFile)).flatMap { try? JSONDecoder().decode([LLMEndpointProfile].self, from: $0) } ?? []
        if let idx = items.firstIndex(where: { $0.id == profile.id }) {
            items[idx] = profile
        } else {
            items.append(profile)
        }
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        try encoder.encode(items).write(to: endpointsFile, options: .atomic)
    }

    public func deleteEndpoint(id: String) throws {
        lock.lock()
        defer { lock.unlock() }
        var items = (try? Data(contentsOf: endpointsFile)).flatMap { try? JSONDecoder().decode([LLMEndpointProfile].self, from: $0) } ?? []
        items.removeAll { $0.id == id }
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        try encoder.encode(items).write(to: endpointsFile, options: .atomic)
    }
}
