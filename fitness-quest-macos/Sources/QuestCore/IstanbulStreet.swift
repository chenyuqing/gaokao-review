import CoreGraphics
import Foundation

/// Original straight three-lane projection shared by the runner, items and pickup effects.
public struct IstanbulStreet {
    private let viewport: CGSize

    public init(viewport: CGSize) { self.viewport = viewport }

    public func point(lane: Double, depth: Double) -> CGPoint {
        let near = pow(max(0, depth), 2.1)
        let horizon = viewport.height * (viewport.width < viewport.height ? 0.61 : 0.52)
        let pickup = viewport.height * 0.20
        let spread = viewport.width * (0.025 + 0.24 * near)
        return CGPoint(x: viewport.width / 2 + CGFloat(lane) * spread,
                       y: horizon - (horizon - pickup) * near)
    }
}
