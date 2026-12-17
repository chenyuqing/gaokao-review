import Foundation
import CoreVideo
import QuestCore
import QuestCapture
import QuestLink

var failures = 0
func check(_ value: @autoclosure () -> Bool, _ name: String) {
    if value() { print("PASS \(name)") } else { failures += 1; print("FAIL \(name)") }
}
let pose = PoseFrame(points: [.leftShoulder: BodyPoint(0.4, 0.7)], timestamp: 12, personCount: 1)
let frame = CameraWireFrame(sequence: 42, pose: pose, jpeg: Data([0xff,0xd8,0xff,0xd9]), lens: "前置", blurred: true)
let data = try JSONEncoder().encode(frame)
let decoded = try JSONDecoder().decode(CameraWireFrame.self, from: data)
check(decoded.isValid && decoded.sequence == 42 && decoded.lens == "前置" && decoded.blurred, "wire roundtrip preserves frame metadata")
check(decoded.pose.points[.leftShoulder]?.x == 0.4, "wire roundtrip preserves mirrored pose")
var headFrame = frame
headFrame.pose.heads = [HeadObservation(x:0.5,y:0.6,width:0.2,height:0.25)]
let headDecoded = try JSONDecoder().decode(CameraWireFrame.self,from:JSONEncoder().encode(headFrame))
check(headDecoded.isValid && headDecoded.pose.heads == headFrame.pose.heads, "wire preserves head geometry for Mac flight")
headFrame.pose.heads?[0].y = .nan
check(!headFrame.isValid, "nonfinite head rejected")
headFrame.pose.heads = Array(repeating:HeadObservation(x:0.5,y:0.6,width:0.2,height:0.25),count:11)
check(!headFrame.isValid, "excessive head count rejected")
headFrame.pose.heads = [HeadObservation(x:0.01,y:0.6,width:0.2,height:0.25)]
check(!headFrame.isValid, "out of frame face rejected")
check(decoded.captureGeneration == nil, "legacy frame has no capture generation")
var restarted = frame
restarted.captureGeneration = 7
let restartedData = try JSONEncoder().encode(restarted)
let restartedDecoded = try JSONDecoder().decode(CameraWireFrame.self, from: restartedData)
check(restartedDecoded.isValid && restartedDecoded.captureGeneration == 7, "wire preserves capture generation")
restarted.captureGeneration = 8
let nextCapture = try JSONDecoder().decode(CameraWireFrame.self, from: JSONEncoder().encode(restarted))
check(nextCapture.lens == restartedDecoded.lens && nextCapture.captureGeneration != restartedDecoded.captureGeneration, "same lens restart remains distinguishable")
var legacyObject = try JSONSerialization.jsonObject(with: restartedData) as! [String: Any]
legacyObject.removeValue(forKey: "captureGeneration")
let legacyDecoded = try JSONDecoder().decode(CameraWireFrame.self, from: JSONSerialization.data(withJSONObject: legacyObject))
check(legacyDecoded.isValid && legacyDecoded.captureGeneration == nil, "old version-1 payload remains decodable")
var invalid = frame; invalid.version = 2; check(!invalid.isValid, "unknown protocol rejected")
invalid = frame; invalid.jpeg = Data(); check(!invalid.isValid, "empty image rejected")
invalid = frame; invalid.jpeg = Data(repeating: 0, count: 700001); check(!invalid.isValid, "oversized image rejected")
invalid = frame; invalid.lens = String(repeating: "a", count: 121); check(!invalid.isValid, "oversized lens rejected")
invalid = frame; invalid.pose = PoseFrame(points: [.nose: BodyPoint(.nan, 0.5)], timestamp: 1, personCount: 1); check(!invalid.isValid, "nonfinite joint rejected")
invalid = frame; invalid.pose = PoseFrame(points: [.nose: BodyPoint(1.1, 0.5)], timestamp: 1, personCount: 1); check(!invalid.isValid, "out of bounds joint rejected")
invalid = frame; invalid.pose = PoseFrame(points: [:], timestamp: .infinity, personCount: 0); check(!invalid.isValid, "nonfinite clock rejected")
var pixelBuffer: CVPixelBuffer?
var cast = CastInfo(title: "纽约", instruction: "胸前交替抬手", hint: "跟着示范", status: "练习中", metric: "3/8", progress: 0.4, cameraJPEG: frame.jpeg)
var castFrame = frame; castFrame.cast = cast
let castDecoded = try JSONDecoder().decode(CameraWireFrame.self, from: JSONEncoder().encode(castFrame))
check(castDecoded.isValid && castDecoded.cast?.title == cast.title && castDecoded.cast?.cameraJPEG == frame.jpeg, "game cast roundtrip preserves display and camera")
for progress in [-0.1, 1.1, .nan, .infinity] {
    cast.progress = progress; castFrame.cast = cast
    check(!castFrame.isValid, "invalid cast progress rejects whole frame")
}
cast.progress = 0.4; cast.cameraJPEG = Data(repeating: 0, count: 120000)
check(!cast.isValid, "oversized cast camera rejected")
cast.cameraJPEG = nil; cast.title = String(repeating: "字", count: 400)
check(!cast.isValid, "cast text limit counts encoded bytes")
CVPixelBufferCreate(kCFAllocatorDefault, 320, 240, kCVPixelFormatType_32BGRA, [kCVPixelBufferCGImageCompatibilityKey: true, kCVPixelBufferCGBitmapContextCompatibilityKey: true] as CFDictionary, &pixelBuffer)
if let buffer = pixelBuffer {
    CVPixelBufferLockBaseAddress(buffer, [])
    let stride = CVPixelBufferGetBytesPerRow(buffer)
    let ptr = CVPixelBufferGetBaseAddress(buffer)!.assumingMemoryBound(to: UInt8.self)
    for y in 0..<240 { for x in 0..<320 {
        let offset = y*stride+x*4; let color: UInt8 = (x/8+y/8)%2 == 0 ? 245 : 40
        ptr[offset] = color; ptr[offset+1] = color; ptr[offset+2] = color; ptr[offset+3] = 255
    } }
    CVPixelBufferUnlockBaseAddress(buffer, [])
    let processor = PoseImageProcessor()
    let sharp = processor.process(buffer, timestamp: 1, blur: false, encodeJPEG: true)
    let blurred = processor.process(buffer, timestamp: 2, blur: true, encodeJPEG: true)
    check(sharp.image?.width == 320 && sharp.image?.height == 240, "raw preview retains full aspect")
    check(blurred.image != nil && !(blurred.jpeg?.isEmpty ?? true), "default blur produces image and relay JPEG")
    check(sharp.jpeg != blurred.jpeg, "background segmentation path changes preview")
    check(blurred.pose.personCount == 0, "synthetic background never fabricates person")
    check(blurred.pose.heads?.isEmpty == true, "synthetic checkerboard never fabricates a flight controller")
} else { check(false, "pixel buffer allocation") }
print("Checks finished: \(failures) failures")
exit(failures == 0 ? 0 : 1)
