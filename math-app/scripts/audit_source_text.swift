import Foundation
import Vision
import AppKit
let arguments=CommandLine.arguments
if arguments.count<3 { fatalError("Usage: source.webp output.json") }
let imageURL=URL(fileURLWithPath:arguments[1]), destination=URL(fileURLWithPath:arguments[2])
let request=VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.recognitionLanguages=["zh-Hans","en-US"]
request.usesLanguageCorrection=false
try VNImageRequestHandler(url:imageURL).perform([request])
let rows=(request.results ?? []).compactMap { observation -> [String:Any]? in
 guard let candidate=observation.topCandidates(1).first else{return nil}
 let b=observation.boundingBox
 return ["text":candidate.string,"confidence":candidate.confidence,"bbox":[b.minX,1-b.maxY,b.maxX,1-b.minY]]
}
try JSONSerialization.data(withJSONObject:rows,options:[.sortedKeys]).write(to:destination,options:.atomic)
