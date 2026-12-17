import Foundation
import ImageIO
import CoreGraphics

// Inspect the actual alpha masks once, offline. Keep the camera fixed throughout each clip.
let art = URL(fileURLWithPath: "Sources/MoveQuest/Resources/Art")
let manifest = art.appendingPathComponent("real-coach-manifest.json")
let root = try JSONSerialization.jsonObject(with: Data(contentsOf: manifest)) as! [String:Any]
let clips = root["clips"] as! [String:[String:Any]]
func measure(_ path: URL) -> CGRect {
    let source = CGImageSourceCreateWithURL(path as CFURL,nil)!
    let frame = CGImageSourceCreateImageAtIndex(source,0,nil)!
    let w = frame.width, h = frame.height
    precondition(w * 5 == h * 4)
    let ctx = CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,
                       space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.draw(frame,in:CGRect(x:0,y:0,width:w,height:h))
    let bytes = ctx.data!.assumingMemoryBound(to:UInt8.self)
    var l = w, r = 0, t = h, b = 0
    for y in 0..<h {
        for x in 0..<w where bytes[4*(y*w+x)+3] >= 24 {
            l = min(x,l); r = max(x+1,r); t = min(y,t); b = max(y+1,b)
        }
    }
    precondition(r > l && b > t, path.path)
    return CGRect(x:l,y:t,width:r-l,height:b-t).applying(CGAffineTransform(scaleX:1/CGFloat(h),y:1/CGFloat(h)))
}
var results = [String:[[CGFloat]]]()
for key in clips.keys.sorted() {
    let clip = clips[key]!
    let frames = (1...(clip["frameCount"] as! Int)).map { i in
        autoreleasepool { measure(art.appendingPathComponent((clip["filePrefix"] as! String) + String(format:"-%04d.png",i))) }
    }
    let box = frames.reduce(CGRect.null) { $0.union($1) }
    let heights = frames.map(\.height).sorted()
    results[key] = frames.map { [$0.minX,$0.minY,$0.maxX,$0.maxY] }
    print(key, [box.minX,box.minY,box.maxX,box.maxY,heights.first!,heights[frames.count/2],heights.last!].map { String(format:"%.3f",$0) }.joined(separator:" "))
    fflush(stdout)
}
try JSONEncoder().encode(results).write(to:URL(fileURLWithPath:".build/coach-bounds.json"))
