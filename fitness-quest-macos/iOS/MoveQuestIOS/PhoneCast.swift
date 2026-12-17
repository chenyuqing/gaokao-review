import SwiftUI
import UIKit
import SpriteKit
import ImageIO
import QuestCore
import QuestLink

@MainActor final class PhoneCast: ObservableObject {
    static let shared = PhoneCast()
    let link = CameraLink(name: "跃境 iPhone 游戏", purpose: .game)
    @Published var image: CGImage?
    @Published var info: CastInfo?
    @Published var externalCount = 0
    private var sequence: UInt64 = 0
    private var lastFrame = 0.0
    func begin() { link.startSending(); UIApplication.shared.isIdleTimerDisabled = true }
    func stop() { link.stop(); image = nil; info = nil }
    func update(_ model: PhoneGameModel) {
        guard link.active || externalCount > 0 else { return }
        let now = ProcessInfo.processInfo.systemUptime
        guard now-lastFrame >= 0.10 else { return }
        lastFrame = now
        let engine = model.engine, progress = QuestProgress(engine)
        let camera = model.camera.preview.flatMap { Self.cameraThumbnail($0) }
        info = CastInfo(title: engine.isFlyingBird ? "Flying Bird · \(engine.flight.level.city)" : model.city.name,
                        instruction: engine.state == .ready ? "手机上选择活动并开始" : model.currentInstruction,
                        hint: progress.actionLabel ?? progress.detail, status: progress.status,
                        metric: progress.metricValue, progress: progress.total, cameraJPEG: camera)
        if model.page == .game, let view = model.scene.view, let texture = view.texture(from: model.scene) {
            image = texture.cgImage()
        } else {
            image = Art.image("\(model.city.id)-scene").cgImage
        }
        guard let image, let info, link.connectedName != nil else { return }
        let scale = min(1, 960/CGFloat(max(image.width,image.height)))
        let format = UIGraphicsImageRendererFormat(); format.scale = 1; format.opaque = true
        let size = CGSize(width:CGFloat(image.width)*scale,height:CGFloat(image.height)*scale)
        let renderer = UIGraphicsImageRenderer(size:size,format:format)
        let small = renderer.image { _ in UIImage(cgImage:image).draw(in:CGRect(origin:.zero,size:size)) }
        guard let jpeg = small.jpegData(compressionQuality:0.65) else { return }
        sequence &+= 1
        link.send(CameraWireFrame(sequence:sequence,pose:PoseFrame(points:[:],timestamp:now,personCount:0),jpeg:jpeg,lens:"游戏画面",blurred:true,cast:info))
    }
    private static func cameraThumbnail(_ image: CGImage) -> Data? {
        let scale = min(1, 320 / CGFloat(max(image.width, image.height)))
        let size = CGSize(width: CGFloat(image.width)*scale, height: CGFloat(image.height)*scale)
        let format = UIGraphicsImageRendererFormat(); format.scale = 1; format.opaque = true
        let thumbnail = UIGraphicsImageRenderer(size: size, format: format).image { _ in
            UIImage(cgImage: image).draw(in: CGRect(origin: .zero, size: size))
        }
        guard let jpeg = thumbnail.jpegData(compressionQuality: 0.5), jpeg.count < 120_000 else { return nil }
        return jpeg
    }
}

struct PhoneCastControls: View {
    @ObservedObject var cast = PhoneCast.shared
    @ObservedObject var link = PhoneCast.shared.link
    var body: some View {
        VStack(alignment:.leading,spacing:14) {
            Text("把游戏放到大屏").font(.title2.bold())
            Text("手机继续识别动作并保存进度，大屏显示同一场游戏。").font(.callout)
            if link.active {
                Text(link.status).font(.callout)
                Button("停止 Mac 游戏投屏") { cast.stop() }
            } else { PhoneAction(title:"开启 Mac 游戏投屏") { cast.begin() } }
            Text("Mac 跃境 → 接收投屏 → 查找 iPhone。连接后回手机「闯关」继续，语音仍由手机播放。").font(.caption).foregroundStyle(Color.muted)
            Divider()
            Label("电视 / AirPlay",systemImage:"airplay.video").font(.headline)
            Text("iPhone 右上角下滑打开控制中心 → 屏幕镜像 → 选择电视、Apple TV 或支持 AirPlay 的 Mac，再回到跃境。设备需连接同一 Wi-Fi。也可用视频转接器接 HDMI。").font(.callout)
            Text(cast.externalCount > 0 ? "已连接外接大屏 · 正在显示游戏" : "选择 AirPlay 设备需在系统「屏幕镜像」中完成。电视不支持 AirPlay 时，可用 HDMI 连接 Mac 后全屏接收。").font(.caption).foregroundStyle(Color.muted)
        }.padding(18).background(Color.lilac.opacity(0.07),in:RoundedRectangle(cornerRadius:18))
    }
}

@MainActor final class ExternalDisplayDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene:scene)
        window.rootViewController = UIHostingController(rootView:ExternalGameView())
        window.isHidden = false; self.window = window; PhoneCast.shared.externalCount += 1
    }
    func sceneDidDisconnect(_ scene: UIScene) {
        window?.isHidden = true; window = nil
        PhoneCast.shared.externalCount = max(0,PhoneCast.shared.externalCount-1)
    }
}
private struct ExternalGameView: View {
    @ObservedObject var cast = PhoneCast.shared
    var body: some View { CastDisplay(image:cast.image,info:cast.info,waiting:"在 iPhone 上开始活动").ignoresSafeArea() }
}
