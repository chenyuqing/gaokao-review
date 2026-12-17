import CoreGraphics

/// Coordinates measured on the 1280 × 720 promenade, from the bottom left.
public struct ShanghaiPromenade {
    public let backdropCenter: CGPoint
    public let feet: CGPoint

    public init(viewport: CGSize, scaledBackdrop: CGSize) {
        let anchorX: CGFloat = 460.0 / 1280
        let x = scaledBackdrop.width * anchorX
        let target = viewport.width * (viewport.width < viewport.height ? 0.4 : anchorX)
        let left = max(viewport.width - scaledBackdrop.width, min(0, target - x))
        backdropCenter = CGPoint(x: left + scaledBackdrop.width / 2, y: scaledBackdrop.height / 2)
        feet = CGPoint(x: left + x, y: scaledBackdrop.height * (53.0 / 720))
    }
}
