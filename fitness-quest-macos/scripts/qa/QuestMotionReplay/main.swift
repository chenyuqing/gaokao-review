import Foundation
import Vision
import ImageIO
import QuestCore
typealias Joint = QuestCore.Joint

struct ReplayInput: Codable { let move: TrainingMove; let directory: String; var fps: Double = 24; var mirror: Bool = false }
struct ClipObservations: Codable { let move: TrainingMove; let frames: [PoseFrame] }
let args = CommandLine.arguments
if args.contains("--check-layout") {
    try reviewCoachLayout()
    exit(0)
}
let folder = URL(fileURLWithPath: "validation/city-release-0.7.0")
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
let cached = folder.appendingPathComponent("vision-source-poses.json")
var clips: [ClipObservations]
if args.contains("--detect") || args.contains("--detect-new") {
    let existing = (try? JSONDecoder().decode([ClipObservations].self,from:Data(contentsOf:cached))) ?? []
    let inputs = try JSONDecoder().decode([ReplayInput].self,from:Data(contentsOf:folder.appendingPathComponent("replay-inputs.json")))
    let map: [(Joint,VNHumanBodyPoseObservation.JointName)] = [(.nose,.nose),(.neck,.neck),(.leftShoulder,.leftShoulder),(.rightShoulder,.rightShoulder),(.leftElbow,.leftElbow),(.rightElbow,.rightElbow),(.leftWrist,.leftWrist),(.rightWrist,.rightWrist),(.leftHip,.leftHip),(.rightHip,.rightHip),(.leftKnee,.leftKnee),(.rightKnee,.rightKnee),(.leftAnkle,.leftAnkle),(.rightAnkle,.rightAnkle)]
    clips = try inputs.map { input in
        if !args.contains("--detect"), let clip = existing.first(where: { $0.move == input.move }) { return clip }
        let paths = try FileManager.default.contentsOfDirectory(at:URL(fileURLWithPath:input.directory),includingPropertiesForKeys:nil).filter { $0.pathExtension == "png" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
        var frames: [PoseFrame] = []
        for (i,path) in paths.enumerated() {
            guard let src = CGImageSourceCreateWithURL(path as CFURL,nil), let image = CGImageSourceCreateImageAtIndex(src,0,nil) else { throw NSError(domain:"InvalidFrame",code:i) }
            let req = VNDetectHumanBodyPoseRequest()
            try VNImageRequestHandler(cgImage:image,orientation:.up).perform([req])
            var points: [Joint:BodyPoint] = [:]
            if let obs = req.results?.first, let recognized = try? obs.recognizedPoints(.all) {
                for (j,k) in map { if let p = recognized[k] { points[j] = BodyPoint(input.mirror ? p.location.x : 1-p.location.x,p.location.y,confidence:Double(p.confidence)) } }
            }
            if input.mirror {
                let pairs: [(Joint,Joint)] = [(.leftShoulder,.rightShoulder),(.leftElbow,.rightElbow),(.leftWrist,.rightWrist),(.leftHip,.rightHip),(.leftKnee,.rightKnee),(.leftAnkle,.rightAnkle)]
                for (l,r) in pairs { let old = points[l]; points[l] = points[r];points[r] = old }
            }
            frames.append(PoseFrame(points:points,timestamp:Double(i)/input.fps,personCount:points.isEmpty ? 0 : 1))
        }
        print("DETECTED \(input.move) \(frames.count) frames");fflush(stdout)
        return ClipObservations(move:input.move,frames:frames)
    }
    try JSONEncoder().encode(clips).write(to:cached,options:.atomic)
} else { clips = try JSONDecoder().decode([ClipObservations].self,from:Data(contentsOf:cached)) }
// Replay through the same interpreter as the apps. Skip writing the original
// release report when testing sparse input and intermittent joint loss.
let difficulty: RecognitionDifficulty = args.contains("--easy") ? .easy : .hard
if args.contains("--side-reach") {
    let frames = clips.first { $0.move == .sideReach }!.frames
    func check(_ name: String, joints: Set<Joint>, scaleX: Double = 1, scaleY: Double = 1, stride: Int = 1, still: Bool = false) {
        var input = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
        input.setTraining(.sideReach, context: "side-reach", difficulty:difficulty)
        var held = 0, count = 0
        for (i,frame) in frames.enumerated() where i % stride == 0 {
            var f = still ? frames[0] : frame
            f.timestamp = frame.timestamp
            f.points = f.points.filter { joints.contains($0.key) }.mapValues {
                BodyPoint(0.5+($0.x-0.5)*scaleX,0.5+($0.y-0.5)*scaleY,confidence:$0.confidence)
            }
            if let s = input.consume(f).training, s.visible && s.holding { held += 1 }
            count += 1
        }
        print("\(name) held \(held)/\(count)")
    }
    let shoulders: Set<Joint> = [.leftShoulder,.rightShoulder]
    let upper = shoulders.union([.nose,.neck])
    check("original",joints:Set(frames.flatMap { $0.points.keys }))
    check("no arms or hips",joints:upper)
    check("only shoulders",joints:shoulders)
    check("mirrored portrait",joints:upper,scaleX:-1.7)
    check("small portrait 8fps",joints:shoulders,scaleX:0.70,scaleY:0.40,stride:3)
    check("still",joints:upper,still:true)
    exit(0)
}
if args.contains("--tolerance") {
    let offsets = args.contains("--offsets")
    print("move,original,sparse,occluded,still" + (offsets ? ",sparse1,sparse2,sparseOccluded" : "") + " (reps or visible hold frames)")
    for clip in clips {
        func replay(_ frames: [PoseFrame], _ label: String) -> Int {
            var input = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
            input.setTraining(clip.move, context: "replay", difficulty:difficulty)
            let trace = args.contains("--events") && !clip.move.isHold
            return frames.reduce(0) { count, frame in
                guard let s = input.consume(frame).training, s.visible else { return count }
                if trace && s.completed {
                    let line = "\(clip.move.rawValue) \(label) \(String(format: "%.3f", frame.timestamp))s\n"
                    FileHandle.standardError.write(Data(line.utf8))
                }
                return count + ((clip.move.isHold ? s.holding : s.completed) ? 1 : 0)
            }
        }
        func sparse(_ offset: Int) -> [PoseFrame] {
            clip.frames.enumerated().compactMap { $0.offset % 3 == offset ? $0.element : nil }
        }
        func occluded(_ frames: [PoseFrame]) -> [PoseFrame] {
            frames.enumerated().map { i, frame in
                var f = frame
                if i % 13 == 6 {
                    for joint in [Joint.leftWrist, .rightWrist, .leftElbow, .rightElbow,
                                  .leftKnee, .rightKnee, .leftAnkle, .rightAnkle] {
                        f.points[joint] = nil
                    }
                }
                return f
            }
        }
        let still = clip.frames.map { frame in
            var f = clip.frames[0]
            f.timestamp = frame.timestamp
            return f
        }
        var results = [replay(clip.frames, "original"), replay(sparse(0), "sparse"),
                       replay(occluded(clip.frames), "occluded"), replay(still, "still")]
        if offsets {
            results += [replay(sparse(1), "sparse1"), replay(sparse(2), "sparse2"),
                        replay(occluded(sparse(0)), "sparseOccluded")]
        }
        print(([clip.move.rawValue] + results.map(String.init)).joined(separator: ","))
    }
    exit(0)
}
var report: [[String:Any]] = []
for clip in clips {
    var r = TrainingRecognizer(move:clip.move), visible = 0, hold = 0, events = 0
    for f in clip.frames { if let s=r.consume(f) { if s.visible {visible += 1};if s.holding {hold += 1};if s.completed {events += 1} } }
    let row: [String:Any] = ["move":clip.move.rawValue,"frames":clip.frames.count,"visible":visible,"hold_frames":hold,"repetitions":events,"note":"source-video replay only; not a measured user accuracy benchmark"]
    report.append(row);print("REPLAY \(clip.move): visible=\(visible)/\(clip.frames.count) holds=\(hold) reps=\(events)")
}
try JSONSerialization.data(withJSONObject:report,options:[.prettyPrinted,.sortedKeys]).write(to:folder.appendingPathComponent("vision-replay-report.json"))
