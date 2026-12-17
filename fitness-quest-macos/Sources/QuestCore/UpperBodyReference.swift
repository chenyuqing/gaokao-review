import Foundation

/// A relative game-control reference, not an anatomical measurement.
struct UpperBodyReference: Sendable {
    let centerX: Double
    let shoulderY: Double
    let width: Double
    let sourceChanged: Bool
}

/// Keeps a stable origin when close framing hides one or both shoulders.
/// Co-visible anchors learn their offsets; changing to a previously unseen
/// anchor preserves position and breaks gesture continuity for that frame.
struct UpperBodyTracker: Sendable {
    private enum Source: CaseIterable { case shoulders, face, neck, nose, left, right }
    private var source: Source?
    private var offsets: [Source: BodyPoint] = [:]
    private var last: UpperBodyReference?

    static func visible(_ joint: Joint, in frame: PoseFrame) -> BodyPoint? {
        guard let p = frame.points[joint], p.confidence.isFinite, p.confidence >= 0.25,
              p.x.isFinite, p.y.isFinite, p.x > 0.005, p.x < 0.995,
              p.y > 0.005, p.y < 0.995 else { return nil }
        return p
    }

    mutating func observe(_ frame: PoseFrame) -> UpperBodyReference? {
        let faces = frame.heads ?? []
        guard frame.personCount >= 0, frame.personCount <= 1, faces.count <= 1 else {
            source = nil; return nil
        }
        let face = faces.first.flatMap { value -> HeadObservation? in
            value.isValid && value.confidence >= 0.4 && value.width >= 0.06 && value.height >= 0.08 ? value : nil
        }
        guard frame.personCount == 1 || face != nil else { source = nil; return nil }
        let left = Self.visible(.leftShoulder, in: frame)
        let right = Self.visible(.rightShoulder, in: frame)
        let shoulderWidth = left.flatMap { l in right.map { abs(l.x - $0.x) } }
        let width = last?.width ?? (shoulderWidth.flatMap { $0 > 0.08 ? $0 : nil }
            ?? face.map { min(0.95, max(0.16, $0.width * 2.1)) } ?? 0.35)
        var anchors: [Source: BodyPoint] = [:]
        if let l = left, let r = right, abs(l.x - r.x) > 0.08 {
            anchors[.shoulders] = BodyPoint((l.x + r.x) / 2, (l.y + r.y) / 2)
        }
        if let face { anchors[.face] = BodyPoint(face.x, face.y - face.height * 0.8) }
        anchors[.neck] = Self.visible(.neck, in: frame)
        if let nose = Self.visible(.nose, in: frame), nose.confidence >= 0.4 {
            anchors[.nose] = BodyPoint(nose.x, nose.y - width * 0.45)
        }
        if let left { anchors[.left] = BodyPoint(left.x + width / 2, left.y) }
        if let right { anchors[.right] = BodyPoint(right.x - width / 2, right.y) }
        guard let selected = source.flatMap({ anchors[$0] == nil ? nil : $0 })
                ?? Source.allCases.first(where: { anchors[$0] != nil }),
              let anchor = anchors[selected] else { source = nil; return nil }
        let changed = last != nil && source != selected
        let offset = offsets[selected] ?? last.map {
            BodyPoint($0.centerX - anchor.x, $0.shoulderY - anchor.y)
        } ?? BodyPoint(0, 0)
        let result = UpperBodyReference(centerX: anchor.x + offset.x,
                                        shoulderY: anchor.y + offset.y,
                                        width: width, sourceChanged: changed)
        for (key, point) in anchors {
            offsets[key] = BodyPoint(result.centerX - point.x, result.shoulderY - point.y)
        }
        source = selected; last = result
        return result
    }
}
