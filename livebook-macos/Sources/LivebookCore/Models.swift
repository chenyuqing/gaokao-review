import Foundation

public enum SubjectKind: String, Codable, CaseIterable, Sendable {
    case chinese = "语文"
    case math = "数学"
    case english = "英语"
    case physics = "物理"
    case chemistry = "化学"
    case biology = "生物"
    case history = "历史"
    case politics = "政治"
    case geography = "地理"

    public static func from(raw: String) -> SubjectKind? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let aliases: [String: SubjectKind] = [
            "chinese": .chinese, "语文": .chinese, "yuwen": .chinese,
            "math": .math, "mathematics": .math, "数学": .math, "shuxue": .math,
            "english": .english, "英语": .english, "yingyu": .english,
            "physics": .physics, "物理": .physics, "wuli": .physics,
            "chemistry": .chemistry, "化学": .chemistry, "huaxue": .chemistry,
            "biology": .biology, "生物": .biology, "shengwu": .biology,
            "history": .history, "历史": .history, "lishi": .history,
            "politics": .politics, "政治": .politics, "道德与法治": .politics, "思想政治": .politics,
            "geography": .geography, "地理": .geography, "dili": .geography
        ]
        if let direct = aliases[trimmed] { return direct }
        return SubjectKind.allCases.first { trimmed.contains($0.rawValue) }
    }
}

public struct LivebookPackage: Codable, Sendable {
    public var id: String
    public var title: String
    public var subtitle: String
    public var subject: SubjectKind
    public var grade: String
    public var edition: String
    public var createdAt: String
    public var sourcePdfName: String
    public var sourceSha256: String
    public var pageCount: Int
    public var toc: [TOCItem]
    public var units: [LivebookUnit]

    public init(
        id: String,
        title: String,
        subtitle: String,
        subject: SubjectKind,
        grade: String,
        edition: String,
        createdAt: String,
        sourcePdfName: String,
        sourceSha256: String,
        pageCount: Int,
        toc: [TOCItem],
        units: [LivebookUnit]
    ) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
        self.subject = subject
        self.grade = grade
        self.edition = edition
        self.createdAt = createdAt
        self.sourcePdfName = sourcePdfName
        self.sourceSha256 = sourceSha256
        self.pageCount = pageCount
        self.toc = toc
        self.units = units
    }
}

public struct TOCItem: Codable, Sendable, Equatable {
    public var id: String
    public var title: String
    public var startPage: Int
    public var endPage: Int
    public var level: Int

    public init(id: String, title: String, startPage: Int, endPage: Int, level: Int = 1) {
        self.id = id
        self.title = title
        self.startPage = startPage
        self.endPage = endPage
        self.level = level
    }
}

public struct LivebookUnit: Codable, Sendable {
    public var id: String
    public var title: String
    public var subtitle: String
    public var startPage: Int
    public var endPage: Int
    public var summary: String
    public var stageSpec: StageSpec
    public var sections: [LessonSection]
    public var keyConcepts: [KeyConcept]
    public var quizzes: [QuizQuestion]
    public var pageBlanks: [PageBlank]
    public var inquiryTasks: [InquiryTask]
    public var duration: Double

    public init(
        id: String,
        title: String,
        subtitle: String,
        startPage: Int,
        endPage: Int,
        summary: String,
        stageSpec: StageSpec,
        sections: [LessonSection],
        keyConcepts: [KeyConcept],
        quizzes: [QuizQuestion],
        pageBlanks: [PageBlank],
        inquiryTasks: [InquiryTask],
        duration: Double
    ) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
        self.startPage = startPage
        self.endPage = endPage
        self.summary = summary
        self.stageSpec = stageSpec
        self.sections = sections
        self.keyConcepts = keyConcepts
        self.quizzes = quizzes
        self.pageBlanks = pageBlanks
        self.inquiryTasks = inquiryTasks
        self.duration = duration
    }
}

public struct StageSpec: Codable, Sendable {
    public var themeColor: String
    public var skyColor: String
    public var groundColor: String
    public var headlineHighlight: String
    public var visualKind: String
    public var sceneObjects: [SceneObject]
    public var interactivePins: [ScenePin]
    public var controls: [ControlParam]
    public var diagramNodes: [DiagramNode]
    public var diagramEdges: [DiagramEdge]

    public init(
        themeColor: String,
        skyColor: String,
        groundColor: String,
        headlineHighlight: String,
        visualKind: String,
        sceneObjects: [SceneObject],
        interactivePins: [ScenePin],
        controls: [ControlParam],
        diagramNodes: [DiagramNode],
        diagramEdges: [DiagramEdge]
    ) {
        self.themeColor = themeColor
        self.skyColor = skyColor
        self.groundColor = groundColor
        self.headlineHighlight = headlineHighlight
        self.visualKind = visualKind
        self.sceneObjects = sceneObjects
        self.interactivePins = interactivePins
        self.controls = controls
        self.diagramNodes = diagramNodes
        self.diagramEdges = diagramEdges
    }
}

public struct SceneObject: Codable, Sendable {
    public var id: String
    public var kind: String
    public var label: String
    public var color: String
    public var position: [Double]
    public var scale: [Double]
    public var rotation: [Double]
    public var sectionIndex: Int
    public var motion: String
    public var paramBind: String?
    public var opacity: Double?

    public init(
        id: String,
        kind: String,
        label: String,
        color: String,
        position: [Double],
        scale: [Double],
        rotation: [Double],
        sectionIndex: Int,
        motion: String,
        paramBind: String? = nil,
        opacity: Double? = nil
    ) {
        self.id = id
        self.kind = kind
        self.label = label
        self.color = color
        self.position = position
        self.scale = scale
        self.rotation = rotation
        self.sectionIndex = sectionIndex
        self.motion = motion
        self.paramBind = paramBind
        self.opacity = opacity
    }
}

public struct ScenePin: Codable, Sendable {
    public var id: String
    public var title: String
    public var subtitle: String
    public var xPercent: Double
    public var yPercent: Double
    public var icon: String
    public var sectionIndex: Int
    public var pageNumber: Int
    public var clueLineIndex: Int

    public init(
        id: String,
        title: String,
        subtitle: String,
        xPercent: Double,
        yPercent: Double,
        icon: String,
        sectionIndex: Int,
        pageNumber: Int,
        clueLineIndex: Int
    ) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
        self.xPercent = xPercent
        self.yPercent = yPercent
        self.icon = icon
        self.sectionIndex = sectionIndex
        self.pageNumber = pageNumber
        self.clueLineIndex = clueLineIndex
    }
}

public struct ControlParam: Codable, Sendable {
    public var key: String
    public var label: String
    public var unit: String
    public var min: Double
    public var max: Double
    public var step: Double
    public var value: Double

    public init(key: String, label: String, unit: String, min: Double, max: Double, step: Double, value: Double) {
        self.key = key
        self.label = label
        self.unit = unit
        self.min = min
        self.max = max
        self.step = step
        self.value = value
    }
}

public struct DiagramNode: Codable, Sendable {
    public var id: String
    public var title: String
    public var detail: String
    public var xPercent: Double
    public var yPercent: Double
    public var tone: String
    public var sectionIndex: Int

    public init(id: String, title: String, detail: String, xPercent: Double, yPercent: Double, tone: String, sectionIndex: Int) {
        self.id = id
        self.title = title
        self.detail = detail
        self.xPercent = xPercent
        self.yPercent = yPercent
        self.tone = tone
        self.sectionIndex = sectionIndex
    }
}

public struct DiagramEdge: Codable, Sendable {
    public var from: String
    public var to: String
    public var label: String?

    public init(from: String, to: String, label: String? = nil) {
        self.from = from
        self.to = to
        self.label = label
    }
}

public struct LessonSection: Codable, Sendable {
    public var title: String
    public var subtitle: String
    public var pageNumber: Int
    public var cues: [LessonCue]

    public init(title: String, subtitle: String, pageNumber: Int, cues: [LessonCue]) {
        self.title = title
        self.subtitle = subtitle
        self.pageNumber = pageNumber
        self.cues = cues
    }
}

public struct LessonCue: Codable, Sendable {
    public var text: String
    public var note: String
    public var pageNumber: Int
    public var lang: String
    public var focusTerm: String?
    public var begin: Double
    public var end: Double
    public var audioPath: String?

    public init(
        text: String,
        note: String,
        pageNumber: Int,
        lang: String,
        focusTerm: String? = nil,
        begin: Double = 0,
        end: Double = 3,
        audioPath: String? = nil
    ) {
        self.text = text
        self.note = note
        self.pageNumber = pageNumber
        self.lang = lang
        self.focusTerm = focusTerm
        self.begin = begin
        self.end = end
        self.audioPath = audioPath
    }
}

public struct KeyConcept: Codable, Sendable {
    public var id: String
    public var term: String
    public var symbol: String
    public var meaning: String
    public var example: String
    public var pageNumber: Int
    public var sectionIndex: Int
    public var cueIndex: Int
    public var audioPath: String?

    public init(
        id: String,
        term: String,
        symbol: String,
        meaning: String,
        example: String,
        pageNumber: Int,
        sectionIndex: Int,
        cueIndex: Int,
        audioPath: String? = nil
    ) {
        self.id = id
        self.term = term
        self.symbol = symbol
        self.meaning = meaning
        self.example = example
        self.pageNumber = pageNumber
        self.sectionIndex = sectionIndex
        self.cueIndex = cueIndex
        self.audioPath = audioPath
    }
}

public struct QuizQuestion: Codable, Sendable {
    public var category: String
    public var question: String
    public var options: [String]
    public var correctIndex: Int
    public var explanation: String
    public var sectionIndex: Int
    public var cueIndex: Int
    public var pageNumber: Int

    public init(
        category: String,
        question: String,
        options: [String],
        correctIndex: Int,
        explanation: String,
        sectionIndex: Int,
        cueIndex: Int,
        pageNumber: Int
    ) {
        self.category = category
        self.question = question
        self.options = options
        self.correctIndex = correctIndex
        self.explanation = explanation
        self.sectionIndex = sectionIndex
        self.cueIndex = cueIndex
        self.pageNumber = pageNumber
    }
}

public struct PageBlank: Codable, Sendable {
    public var id: String
    public var pageNumber: Int
    public var prompt: String
    public var anchorQuote: String
    public var targetPhrase: String
    public var options: [String]
    public var correctIndex: Int
    public var explanation: String
    public var xPercent: Double
    public var yPercent: Double
    public var widthPercent: Double

    public init(
        id: String,
        pageNumber: Int,
        prompt: String,
        anchorQuote: String,
        targetPhrase: String,
        options: [String],
        correctIndex: Int,
        explanation: String,
        xPercent: Double,
        yPercent: Double,
        widthPercent: Double
    ) {
        self.id = id
        self.pageNumber = pageNumber
        self.prompt = prompt
        self.anchorQuote = anchorQuote
        self.targetPhrase = targetPhrase
        self.options = options
        self.correctIndex = correctIndex
        self.explanation = explanation
        self.xPercent = xPercent
        self.yPercent = yPercent
        self.widthPercent = widthPercent
    }
}

public struct InquiryTask: Codable, Sendable {
    public var title: String
    public var pageNumber: Int
    public var prompts: [String]
    public var starters: [String]
    public var selfChecks: [String]

    public init(title: String, pageNumber: Int, prompts: [String], starters: [String], selfChecks: [String]) {
        self.title = title
        self.pageNumber = pageNumber
        self.prompts = prompts
        self.starters = starters
        self.selfChecks = selfChecks
    }
}

public struct PDFToken: Codable, Sendable {
    public var text: String
    public var x: Double
    public var y: Double
    public var w: Double
    public var h: Double

    public init(text: String, x: Double, y: Double, w: Double, h: Double) {
        self.text = text
        self.x = x
        self.y = y
        self.w = w
        self.h = h
    }
}

public struct PDFPageData: Codable, Sendable {
    public var pageNumber: Int
    public var ratio: Double
    public var usedOCR: Bool
    public var plainText: String
    public var lines: [[PDFToken]]

    public init(pageNumber: Int, ratio: Double, usedOCR: Bool, plainText: String, lines: [[PDFToken]]) {
        self.pageNumber = pageNumber
        self.ratio = ratio
        self.usedOCR = usedOCR
        self.plainText = plainText
        self.lines = lines
    }
}

public enum EndpointProtocol: String, Codable, Sendable {
    case chatCompletions = "chat_completions"
    case responses = "responses"
}

public struct LLMEndpointProfile: Codable, Sendable, Identifiable {
    public var id: String
    public var name: String
    public var baseUrl: String
    public var model: String
    public var endpointProtocol: EndpointProtocol
    public var noAuth: Bool
    public var keyRef: String
    public var updatedAt: String

    enum CodingKeys: String, CodingKey {
        case id, name, baseUrl, model, noAuth, keyRef, updatedAt
        case endpointProtocol = "protocol"
    }

    public init(
        id: String,
        name: String,
        baseUrl: String,
        model: String,
        endpointProtocol: EndpointProtocol,
        noAuth: Bool,
        keyRef: String,
        updatedAt: String
    ) {
        self.id = id
        self.name = name
        self.baseUrl = baseUrl
        self.model = model
        self.endpointProtocol = endpointProtocol
        self.noAuth = noAuth
        self.keyRef = keyRef
        self.updatedAt = updatedAt
    }
}
