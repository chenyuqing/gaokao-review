import Foundation

public enum CameraKind: Int, Sendable { case builtIn, localUSB, continuity }
public struct CameraCandidate: Sendable {
    public var id: String
    public var kind: CameraKind
    public init(id: String, kind: CameraKind) { self.id = id; self.kind = kind }
}
public enum CameraPolicy {
    /// Honor a deliberate selection and never switch a live feed automatically.
    public static func preferred(_ devices: [CameraCandidate], current: String, manual: Bool, active: Bool) -> String {
        if devices.contains(where: { $0.id == current }), manual || active { return current }
        return devices.enumerated().min { a, b in
            a.element.kind == b.element.kind ? a.offset < b.offset : a.element.kind.rawValue < b.element.kind.rawValue
        }?.element.id ?? ""
    }
}
