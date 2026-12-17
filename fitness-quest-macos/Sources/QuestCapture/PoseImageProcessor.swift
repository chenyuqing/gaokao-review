import Foundation
import Vision
import CoreImage
import CoreVideo
import ImageIO
import QuestCore

public struct ProcessedFrame {
    public let pose: PoseFrame
    public let image: CGImage?
    public let jpeg: Data?
}

/// Serial-queue confined processor. Pose uses the raw frame; segmentation affects preview only.
public final class PoseImageProcessor {
    private let context = CIContext(options: [.cacheIntermediates: false])
    private let poseRequest = VNDetectHumanBodyPoseRequest()
    private let handRequest = VNDetectHumanHandPoseRequest()
    private let faceRequest = VNDetectFaceRectanglesRequest()
    private let maskRequest = VNGeneratePersonSegmentationRequest()
    public init() {
        handRequest.maximumHandCount = 2
        maskRequest.qualityLevel = .balanced
        maskRequest.outputPixelFormat = kCVPixelFormatType_OneComponent8
    }
    public func process(_ buffer: CVPixelBuffer, timestamp: Double, blur: Bool = true, encodeJPEG: Bool = false) -> ProcessedFrame {
        var points: [QuestCore.Joint: BodyPoint] = [:]
        var count = 0
        var heads: [HeadObservation] = []
        let handler = VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up)
        // Face rectangles support close framing with no shoulders or legs. Body
        // detection remains independent so one failed request cannot erase the other.
        if (try? handler.perform([faceRequest])) != nil {
            heads = (faceRequest.results ?? []).filter { $0.confidence >= 0.4 }.prefix(10).map {
                let rect = $0.boundingBox
                return HeadObservation(x: 1 - rect.midX, y: rect.midY, width: rect.width, height: rect.height,
                                       confidence: Double($0.confidence))
            }.filter(\.isValid)
        }
        do {
            try handler.perform([poseRequest])
            let observations = (poseRequest.results ?? []).filter { observation in
                guard let p = try? observation.recognizedPoints(.all) else { return false }
                // Overall confidence can be low when legs are intentionally outside the frame.
                return (p[.leftShoulder]?.confidence ?? 0) >= 0.25 || (p[.rightShoulder]?.confidence ?? 0) >= 0.25 ||
                    (p[.nose]?.confidence ?? 0) >= 0.4 || (p[.neck]?.confidence ?? 0) >= 0.25 ||
                    (heads.count == 1 && ((p[.leftWrist]?.confidence ?? 0) >= 0.25 || (p[.rightWrist]?.confidence ?? 0) >= 0.25))
            }; count = observations.count
            if let observation = observations.first {
                let recognized = try observation.recognizedPoints(.all)
                let map: [(QuestCore.Joint, VNHumanBodyPoseObservation.JointName)] = [(.nose,.nose),(.neck,.neck),(.leftShoulder,.leftShoulder),(.rightShoulder,.rightShoulder),(.leftElbow,.leftElbow),(.rightElbow,.rightElbow),(.leftWrist,.leftWrist),(.rightWrist,.rightWrist),(.leftHip,.leftHip),(.rightHip,.rightHip),(.leftKnee,.leftKnee),(.rightKnee,.rightKnee),(.leftAnkle,.leftAnkle),(.rightAnkle,.rightAnkle)]
                for (key, name) in map {
                    if let p = recognized[name] { points[key] = BodyPoint(1 - p.location.x, p.location.y, confidence: Double(p.confidence)) }
                }
            }
        } catch { count = 0 }
        if heads.count == 1, count <= 1,
           [QuestCore.Joint.leftWrist, .rightWrist].contains(where: { (points[$0]?.confidence ?? 0) < 0.4 }),
           (try? handler.perform([handRequest])) != nil {
            var hands: [QuestCore.Joint: BodyPoint] = [:]
            for hand in handRequest.results ?? [] {
                let side: QuestCore.Joint
                switch hand.chirality {
                case .left: side = .leftWrist
                case .right: side = .rightWrist
                default: continue
                }
                if let wrist = try? hand.recognizedPoint(.wrist), wrist.confidence >= 0.5 {
                    let point = BodyPoint(1-wrist.location.x, wrist.location.y, confidence: Double(wrist.confidence))
                    if point.confidence > (hands[side]?.confidence ?? 0) { hands[side] = point }
                }
            }
            points = CloseHandFusion.merge(body: points, hands: hands, people: count, faces: heads)
        }
        let source = CIImage(cvPixelBuffer: buffer)
        let factor = min(1, 640 / max(source.extent.width, source.extent.height))
        let small = source.transformed(by: .init(scaleX: factor, y: factor))
        var rendered = small
        if blur {
            let blurred = small.clampedToExtent().applyingFilter("CIGaussianBlur", parameters: [kCIInputRadiusKey: 12]).cropped(to: small.extent)
            // If segmentation fails, blur the entire preview; never silently disclose a sharp background.
            rendered = blurred
            if (try? handler.perform([maskRequest])) != nil, let result = maskRequest.results?.first {
                let mask = CIImage(cvPixelBuffer: result.pixelBuffer)
                let scaled = mask.transformed(by: .init(scaleX: small.extent.width / mask.extent.width, y: small.extent.height / mask.extent.height))
                rendered = small.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: blurred, kCIInputMaskImageKey: scaled])
            }
        }
        let image = context.createCGImage(rendered, from: small.extent)
        let data: Data?
        if encodeJPEG {
            data = context.jpegRepresentation(of: rendered, colorSpace: CGColorSpaceCreateDeviceRGB(), options: [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: 0.60])
        } else { data = nil }
        return ProcessedFrame(pose: PoseFrame(points: points, timestamp: timestamp, personCount: count, heads: heads), image: image, jpeg: data)
    }
}
