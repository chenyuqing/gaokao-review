import SwiftUI
import ImageIO
import QuestLink
import QuestCore

struct CastDisplay: View {
    var image: CGImage?
    var info: CastInfo?
    var waiting: String
    var body: some View {
        GeometryReader { geometry in
            HStack(spacing: 24) {
                ZStack {
                    Color.black.opacity(0.25)
                    if let image {
                        Image(decorative: image, scale: 1).resizable().scaledToFit()
                    } else {
                        VStack(spacing: 20) {
                            Image(systemName: "tv").font(.system(size: 64))
                            Text(waiting).font(.title2).multilineTextAlignment(.center)
                        }.padding(30)
                    }
                }.frame(maxWidth: .infinity, maxHeight: .infinity).clipShape(RoundedRectangle(cornerRadius: Radius.panel))
                VStack(alignment: .leading, spacing: 24) {
                    Text(info?.title ?? "跃境 · 大屏跟练").font(.system(size: 26, weight: .semibold, design: .serif))
                    Text(info?.status ?? waiting).foregroundStyle(.white.opacity(0.7))
                    Text(info?.instruction ?? "在手机上选择城市或飞鸟，开始活动。").font(.system(size: 30, weight: .semibold)).fixedSize(horizontal: false, vertical: true)
                    if let info {
                        Text(info.metric).font(.system(size: 36, weight: .semibold, design: .rounded)).monospacedDigit()
                        ProgressView(value: info.progress).tint(.purple)
                        Text(info.hint).font(.title3).fixedSize(horizontal: false, vertical: true)
                        if let data = info.cameraJPEG, let camera = CastDisplay.cgImage(data) {
                            Image(decorative: camera, scale: 1).resizable().scaledToFit().scaleEffect(x: -1, y: 1)
                                .frame(maxHeight: geometry.size.height*0.28).clipShape(RoundedRectangle(cornerRadius: Radius.card))
                        }
                    }
                    Spacer(minLength: 0)
                    Text("在 iPhone 上操作 · 保持 App 在前台").font(.footnote).foregroundStyle(.white.opacity(0.65))
                }.frame(width: max(230, min(360, geometry.size.width*0.30)))
            }.padding(28)
        }.background(Color(red:0.07,green:0.09,blue:0.13)).foregroundStyle(.white)
    }
    static func cgImage(_ data: Data) -> CGImage? {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
        return CGImageSourceCreateImageAtIndex(source, 0, nil)
    }
}

#if os(macOS)
import AppKit
import ImageIO

@MainActor final class GameCastReceiver: ObservableObject {
    let link = CameraLink(name: "跃境 Mac 大屏", purpose: .game)
    @Published var image: CGImage?
    @Published var info: CastInfo?
    @Published var waiting = "等待手机开启投屏"
    private var lastFrame = 0.0
    private var watchdog: Timer?
    init() {
        link.onFrame = { [weak self] packet in
            guard let self, let info = packet.cast, let image = CastDisplay.cgImage(packet.jpeg) else { return }
            self.image = image; self.info = info; self.lastFrame = ProcessInfo.processInfo.systemUptime
            self.waiting = "已连接"
        }
        link.onDisconnect = { [weak self] in self?.clear("连接已断开，请重新选择手机") }
        watchdog = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.image != nil, ProcessInfo.processInfo.systemUptime-self.lastFrame > 2 else { return }
                self.clear("画面已中断，请回到手机 App")
            }
        }
    }
    private func clear(_ text: String) { image = nil; info = nil; waiting = text }
    func stop() { link.stop(); clear("投屏已结束") }
}
struct MacCastPage: View {
    @StateObject private var receiver = GameCastReceiver()
    var body: some View { MacCastContent(receiver: receiver, link: receiver.link).onDisappear { receiver.stop() } }
}
private struct MacCastContent: View {
    @ObservedObject var receiver: GameCastReceiver
    @ObservedObject var link: CameraLink
    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text("接收 iPhone 游戏投屏").font(.headline)
                Spacer()
                Text(link.connectedName ?? link.status).font(.caption)
                Button(link.active ? "重新查找" : "查找 iPhone") { receiver.stop(); link.startReceiving() }
                Button("全屏") { NSApp.keyWindow?.toggleFullScreen(nil) }
                if link.active { Button("断开") { receiver.stop() } }
            }.padding(16)
            if link.connectedName == nil {
                HStack {
                    Text("手机 → 投屏 → 开启 Mac 游戏投屏，然后选择手机并在手机允许连接。")
                    ForEach(link.peers) { peer in Button(peer.name) { link.connect(peer) }.disabled(link.connecting) }
                }.font(.callout).padding(12)
            }
            CastDisplay(image: receiver.image, info: receiver.info, waiting: receiver.waiting)
        }.frame(minWidth: 1000, minHeight: 650)
    }
}
#endif
