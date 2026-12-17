import Foundation

/// Fresh hand observations supplement cropped body poses; no previous-frame
/// coordinates are retained and a second person always disables this fallback.
public enum CloseHandFusion {
    public static func merge(body: [Joint: BodyPoint], hands: [Joint: BodyPoint], people: Int, faces: [HeadObservation]) -> [Joint: BodyPoint] {
        guard people <= 1, people >= 0, faces.count == 1, faces[0].isValid else { return body }
        func usable(_ p: BodyPoint?, confidence: Double) -> Bool {
            guard let p else { return false }
            return p.confidence.isFinite && p.confidence >= confidence && p.x.isFinite && p.y.isFinite
                && p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98
        }
        var result = body
        for joint in [Joint.leftWrist, .rightWrist] {
            if !usable(body[joint], confidence: 0.4), usable(hands[joint], confidence: 0.5) {
                result[joint] = hands[joint]
            }
        }
        return result
    }
}
