import AppKit
import QuestCore

// Offline layout proof using the packaged alpha masks. Run measure-coach.swift first.
func reviewCoachLayout() throws {
    let art = URL(fileURLWithPath: "Sources/MoveQuest/Resources/Art")
    let manifest = try JSONDecoder().decode(RealCoachManifest.self,
        from: Data(contentsOf: art.appendingPathComponent("real-coach-manifest.json")))
    let boxes = try JSONDecoder().decode([String:[[CGFloat]]].self,
        from: Data(contentsOf:URL(fileURLWithPath:".build/coach-bounds.json")))
    let size = CGSize(width:390,height:844)
    let board = NSImage(size:CGSize(width:1000,height:1760))
    let promenadeArt = NSImage(contentsOf: art.appendingPathComponent("shanghai-scene.png"))!
    func promenade(_ screen: CGSize) -> ShanghaiPromenade {
        let src = promenadeArt.size
        let scale = max(screen.width / src.width, screen.height / src.height)
        let scaled = CGSize(width: src.width * scale, height: src.height * scale)
        return ShanghaiPromenade(viewport: screen, scaledBackdrop: scaled)
    }
    func canvas(_ clip: CoachAnimation, _ screen: CGSize, guide: Bool, touch: Bool, jogging: Bool) -> CGRect {
        var rect = clip.canvas(in: screen, guide: guide, touchControls: touch && !jogging)
        if jogging && !guide {
            let feet = promenade(screen).feet
            rect.origin = CGPoint(x: feet.x - rect.width / 2,
                                  y: screen.height - feet.y - rect.height * (clip.framing?.bottom ?? 0.93))
        }
        return rect
    }
    board.lockFocusFlipped(true)
    NSColor.white.setFill()
    NSRect(origin:.zero,size:board.size).fill()
    var count = 0
    let keys = manifest.clips.keys.sorted()
    for (i,key) in keys.enumerated() {
        let clip = manifest.clips[key]!, frames = boxes[key]!
        precondition(frames.count == clip.frameCount && clip.isValid && clip.framing != nil)
        count += frames.count
        for (screen,guide,touch) in [(size,false,false),(size,false,true),(CGSize(width:320,height:568),false,false),
            (CGSize(width:1280,height:720),false,false),(CGSize(width:270,height:300),true,false),
            (CGSize(width:100,height:126),true,false)] {
            let rect = canvas(clip, screen, guide: guide, touch: touch, jogging: key == "slow-jog")
            var union = CGRect.null
            for box in frames {
                let actual = CGRect(x:rect.minX+box[0]*rect.height,y:rect.minY+box[1]*rect.height,
                    width:(box[2]-box[0])*rect.height,height:(box[3]-box[1])*rect.height)
                precondition(CGRect(origin:.zero,size:screen).contains(actual),key)
                union = union.union(actual)
            }
            if key == "slow-jog" && !guide {
                let feet = promenade(screen).feet
                precondition(abs(union.midX-feet.x) < 0.01 * screen.width && abs(screen.height-union.maxY-feet.y) < 2, key)
                if screen == size && !touch { print(key, Int(union.minY), Int(union.maxY)) }
                continue
            }
            precondition(abs(union.midX/screen.width-0.5)<0.01 && abs(union.midY/screen.height-0.5)<0.04,key)
            if screen == size && !touch {
                precondition(union.minY > 160 && union.maxY < 844-158,key)
                print(key,Int(union.minY),Int(union.maxY))
            }
        }
        let city = key == "slow-jog" ? "shanghai" : key.hasPrefix("band") ? "giza" :
            key.hasPrefix("standing") ? "istanbul" : key.contains("_") ? "newyork" : "london"
        let bg = NSImage(contentsOf:art.appendingPathComponent(city+"-scene.png"))!
        let widest = frames.indices.max { frames[$0][2]-frames[$0][0] < frames[$1][2]-frames[$1][0] }!
        let file = String(format:"%@-%04d.png",clip.filePrefix,widest+1)
        let actor = NSImage(contentsOf:art.appendingPathComponent(file))!
        NSGraphicsContext.saveGraphicsState()
        let transform = NSAffineTransform()
        transform.translateX(by:CGFloat(i%5)*200+2,yBy:CGFloat(i/5)*440+2)
        transform.scale(by:0.5)
        transform.concat()
        NSBezierPath(rect:NSRect(origin:.zero,size:size)).addClip()
        let w = bg.size.width * size.height/bg.size.height
        let off = (city == "shanghai" ? promenade(size).backdropCenter.x : size.width/2) - w/2
        bg.draw(in:NSRect(x:off,y:0,width:w,height:size.height),from:.zero,operation:.sourceOver,fraction:1,respectFlipped:true,hints:nil)
        actor.draw(in:canvas(clip, size, guide: false, touch: false, jogging: key == "slow-jog"),from:.zero,operation:.sourceOver,fraction:1,respectFlipped:true,hints:nil)
        NSGraphicsContext.restoreGraphicsState()
        (key as NSString).draw(at:CGPoint(x:CGFloat(i%5)*200+5,y:CGFloat(i/5)*440+424),
            withAttributes:[.font:NSFont.systemFont(ofSize:11),.foregroundColor:NSColor.black])
    }
    board.unlockFocus()
    let bitmap = NSBitmapImageRep(data:board.tiffRepresentation!)!
    let dest = URL(fileURLWithPath:"validation/coach-layout-0.7.9.jpg")
    try bitmap.representation(using:.jpeg,properties:[.compressionFactor:0.9])!.write(to:dest)
    print("Checked \(count) frames across \(keys.count) clips and 6 layouts")
}
