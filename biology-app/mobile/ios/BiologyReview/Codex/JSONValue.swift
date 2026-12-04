// Adapted from chenyuqing/FrontierAgent android-v0.8.0 (Apache-2.0).
import Foundation

public enum JSONValue: Codable, Sendable, Equatable {
    case object([String: JSONValue]), array([JSONValue]), string(String), number(Double), bool(Bool), null
    public init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if c.decodeNil() { self = .null }
        else if let v = try? c.decode(Bool.self) { self = .bool(v) }
        else if let v = try? c.decode(Double.self) { self = .number(v) }
        else if let v = try? c.decode(String.self) { self = .string(v) }
        else if let v = try? c.decode([JSONValue].self) { self = .array(v) }
        else { self = .object(try c.decode([String: JSONValue].self)) }
    }
    public func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        switch self {
        case .object(let v): try c.encode(v)
        case .array(let v): try c.encode(v)
        case .string(let v): try c.encode(v)
        case .number(let v): try c.encode(v)
        case .bool(let v): try c.encode(v)
        case .null: try c.encodeNil()
        }
    }
    public subscript(_ key: String) -> JSONValue {
        get { object[key] ?? .null }
        set { var values = object; values[key] = newValue; self = .object(values) }
    }
    public var object: [String: JSONValue] { if case .object(let v) = self { v } else { [:] } }
    public var array: [JSONValue] { if case .array(let v) = self { v } else { [] } }
    public var string: String { if case .string(let v) = self { v } else { "" } }
    public init(data: Data) throws { self = try JSONDecoder().decode(Self.self, from: data) }
    public init(json: String) throws { try self.init(data: Data(json.utf8)) }
    public func data(pretty: Bool = false) throws -> Data {
        let e = JSONEncoder(); e.outputFormatting = pretty ? [.sortedKeys, .prettyPrinted, .withoutEscapingSlashes] : [.sortedKeys, .withoutEscapingSlashes]
        return try e.encode(self)
    }
    public func json() throws -> String { String(decoding: try data(), as: UTF8.self) }
    public static func encode<T: Encodable>(_ value: T) throws -> Self { try Self(data: JSONEncoder().encode(value)) }
}
extension JSONValue: ExpressibleByStringLiteral { public init(stringLiteral v: String) { self = .string(v) } }
extension JSONValue: ExpressibleByIntegerLiteral { public init(integerLiteral v: Int) { self = .number(Double(v)) } }
extension JSONValue: ExpressibleByBooleanLiteral { public init(booleanLiteral v: Bool) { self = .bool(v) } }
extension JSONValue: ExpressibleByArrayLiteral { public init(arrayLiteral v: JSONValue...) { self = .array(v) } }
extension JSONValue: ExpressibleByDictionaryLiteral {
    public init(dictionaryLiteral v: (String, JSONValue)...) { self = .object(Dictionary(v, uniquingKeysWith: { _, new in new })) }
}
public struct FAError: Error, LocalizedError, Sendable {
    public let message: String
    public init(_ message: String) { self.message = message }
    public var errorDescription: String? { message }
}
public extension String {
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
    var normalized: String { split(whereSeparator: { $0.isWhitespace }).joined(separator: " ") }
}
