import SwiftUI
import SpriteKit
import QuestCore
import QuestLink

struct RootView: View {
    @Environment(\.openWindow) private var openWindow
    @ObservedObject var model: GameModel
    var body: some View {
        VStack(spacing: 0) {
            if model.screen != .expedition {
                header
                Divider().overlay(Color.ink.opacity(0.06))
            }
            Group {
                switch model.screen {
                case .journey: JourneyView(model: model)
                case .camera: CameraReadyView(model: model, camera: model.camera)
                case .expedition: ExpeditionView(model: model, camera: model.camera)
                case .journal: JournalView(model: model)
                }
            }.frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .background(Color.paper).foregroundStyle(Color.ink)
        .buttonStyle(.plain)
        .sheet(isPresented: $model.showGuide) { guide }
        .sheet(isPresented: $model.showBirdSetup) {
            BirdSetupView(level: $model.birdLevel, difficulty: $model.birdDifficulty,
                          avatar: $model.birdAvatar, collection: $model.birdCollection,
                          archive: model.archive, launch: model.launchBird)
        }
        .alert("离开本次活动？", isPresented: $model.showQuitConfirmation) {
            Button("继续旅程", role: .cancel) {}
            Button("离开", role: .destructive) { model.abandon() }
        } message: { Text("当前进度不会保存。已保存的活动记录会保留。") }
    }
    private var header: some View {
        HStack(spacing: 12) {
            Text("跃境").font(.system(size: 25, weight: .semibold, design: .serif))
            Text("MOVEQUEST").font(.system(size: 10, weight: .medium)).tracking(2)
            Spacer()
            nav("旅程", .journey); nav("活动记录", .journal); nav("相机", .camera)
            Button("接收投屏") { model.pause(); openWindow(id: "cast") }.padding(.horizontal, 12)
            Spacer()
            Button { model.soundEnabled.toggle() } label: {
                Image(systemName: model.soundEnabled ? "speaker.wave.2" : "speaker.slash").frame(width: 30, height: 32)
            }.help(model.soundEnabled ? "关闭提示音" : "开启提示音")
            if model.activeActivity == .journey { Button { model.pause(); model.showGuide = true } label: {
                Image(systemName: "questionmark.circle").frame(width: 30, height: 32)
            }.help("玩法说明") }
        }.padding(.leading, 86).padding(.trailing, 28).frame(height: 65)
    }
    private func nav(_ title: String, _ target: Screen) -> some View {
        Button { model.navigate(target) } label: {
            Text(title).font(.system(size: 14, weight: model.screen == target ? .semibold : .regular))
                .padding(.horizontal, 22).padding(.vertical, 22)
                .overlay(alignment: .bottom) {
                    if model.screen == target || (target == .journey && model.screen == .expedition) {
                        Rectangle().fill(Color.lilac).frame(height: 2)
                    }
                }
        }
    }
    private var guide: some View {
        MotionGuideSheet(profile: model.activeProfile,
                         journeyStyle: model.engine.isActive ? model.engine.journeyStyle : model.journeyStyle,
                         initialLesson: MotionLesson.current(in: model.engine), pausedRun: model.engine.isActive) {
            model.showGuide = false
        }.frame(width: 620, height: 740)
    }

}

struct PrimaryButton: View {
    var title: String
    var symbol = "arrow.right"
    var disabled = false
    var action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack(spacing: 10) { Text(title); Image(systemName: symbol) }
                .font(.system(size: 14, weight: .semibold)).foregroundStyle(.white)
                .padding(.horizontal, 23).frame(height: 43)
                .background(disabled ? Color.muted.opacity(0.5) : Color.ink, in: Capsule())
        }.disabled(disabled)
    }
}

struct JourneyView: View {
    @ObservedObject var model: GameModel
    var body: some View {
        VStack(alignment: .leading, spacing: 22) {
            HStack(alignment: .bottom) {
                VStack(alignment: .leading, spacing: 8) {
                    Text(tightPunct("下一站，动起来。", size: 38)).font(Typo.display)
                    Text("六座城市，随时出发。选择你想去的一站。").font(.system(size: 16)).foregroundStyle(Color.muted)
                }
                Spacer()
            }
            HStack(spacing: 15) {
                ForEach(Array(City.all.enumerated()), id: \.element.id) { index, city in
                    cityCard(city, index: index)
                }
            }.frame(maxHeight: .infinity)
            HStack(spacing: 18) {
                VStack(alignment: .leading, spacing: 4) {
                    Label("Flying Bird 飞鸟", systemImage: "bird.fill").font(.headline)
                    Text("5 座城市 · 3 位旅伴 · 10 种收集物 · 只需脸部入镜").font(.caption).foregroundStyle(Color.muted)
                }
                Spacer()
                if model.engine.isActive {
                    Button("返回\(model.engine.activity.title) →") { model.screen = .expedition }
                } else {
                    PrimaryButton(title: "选择旅伴与关卡", symbol: "bird.fill") { model.openBirdSetup() }
                }
            }.padding(14).background(Color.success.opacity(0.08), in: RoundedRectangle(cornerRadius: Radius.card))
            HStack(spacing: 16) {
                Picker("旅程节奏", selection: $model.intensity) {
                    ForEach(Intensity.allCases, id: \.self) { Text($0.title).tag($0) }
                }.pickerStyle(.segmented).frame(width: 230)
                Text(model.selectedCity.id == "shanghai" ? "\(max(1,min(24,model.jogIntervals))*5) 分钟运动 · 段间休息30秒" : "完成各组动作 · 随时暂停")
                    .font(.system(size: 12)).foregroundStyle(Color.muted)
                Spacer()
                if model.engine.isActive {
                    Button("返回\(model.engine.activity.title) →") { model.screen = .expedition }.foregroundStyle(Color.lilac)
                } else {
                    Button("键盘试玩 \(model.selectedCity.name) →") { model.chooseActivity(.journey); model.start(mode: .keyboard) }
                        .font(.system(size: 13)).foregroundStyle(Color.muted)
                }
            }
            CityWorkoutOptions(cityID: model.selectedCity.id, intervals: $model.jogIntervals, music: $model.jogAudioEnabled, metronome: $model.metronomeEnabled, jumps: $model.includeJumps, recognition: $model.recognition).disabled(model.engine.isActive)
            Divider()
            HStack {
                CameraStatus(camera: model.camera)
                Spacer()
                Text("一个人，一点活动，一座新城市。").font(.system(size: 12)).foregroundStyle(Color.muted)
            }
        }.padding(.horizontal, 38).padding(.top, 26).padding(.bottom, 24)
    }
    private func cityCard(_ city: City, index: Int) -> some View {
        let selected = model.selectedCity.id == city.id
        return GeometryReader { geometry in
            ZStack {
                city.gradient
                Image(nsImage: Art.image("\(city.id)-card")).resizable().scaledToFill()
                    .frame(width: geometry.size.width, height: geometry.size.height * 0.76)
                    .clipped()
                    .mask(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.16), .init(color: .black, location: 1)], startPoint: .top, endPoint: .bottom))
                    .frame(maxHeight: .infinity, alignment: .bottom)
                LinearGradient(stops: [.init(color: .clear, location: 0.5), .init(color: Color.paper.opacity(0.55), location: 0.7), .init(color: Color.paper.opacity(0.92), location: 0.8), .init(color: Color.paper, location: 1)], startPoint: .top, endPoint: .bottom)
                VStack(alignment: .leading, spacing: 5) {
                    HStack { Text(String(format: "%02d", index + 1)); Rectangle().frame(width: 45, height: 0.5); Spacer() }
                        .font(.system(size: 11)).opacity(0.65).padding(.bottom, 8)
                    Text(city.name).font(.system(size: 23, weight: .medium, design: .serif)).lineLimit(1).minimumScaleFactor(0.8)
                    Text(city.english).font(.system(size: 17, design: .serif))
                    Spacer()
                    Text((CityTrainingPlan(cityID: city.id).title)).font(.system(size: 17, weight: .medium, design: .serif))
                    Text(CityTrainingPlan(cityID: city.id).subtitle)
                        .font(.system(size: 11, weight: .medium)).foregroundStyle(Color.ink.opacity(0.72)).lineLimit(2).padding(.bottom, 7)
                    Button {
                        if model.engine.isActive { model.screen = .expedition }
                        else { model.choose(city); model.prepare() }
                    } label: {
                        HStack { Text("出发"); Image(systemName: "arrow.right") }
                            .font(.system(size: 12, weight: .medium)).foregroundStyle(.white)
                            .frame(maxWidth: .infinity).frame(height: 33).background(Color.ink, in: Capsule())
                    }
                }.padding(20)
            }.clipShape(RoundedRectangle(cornerRadius: Radius.card))
                .overlay(RoundedRectangle(cornerRadius: Radius.card).strokeBorder(selected ? Color.lilac : Color.ink.opacity(0.06), lineWidth: selected ? 2 : 1))
                .shadow(color: Color.ink.opacity(selected ? 0.08 : 0.025), radius: 8, y: 4)
                .contentShape(Rectangle()).onTapGesture { if !model.engine.isActive { model.choose(city) } }
                .accessibilityElement(children: .contain).accessibilityLabel("\(city.name)，随时可玩")
        }
    }
}

struct CameraStatus: View {
    @ObservedObject var camera: CameraController
    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: camera.running ? "video.fill" : "video")
            Text(camera.running ? (camera.remoteMode ? "iPhone App 已连接 · 仅设备间传输" : "相机已就绪 · 画面在本机处理") : "准备好相机，即可出发").font(.system(size: 12))
        }.foregroundStyle(Color.muted)
    }
}

struct CameraReadyView: View {
    @ObservedObject var model: GameModel
    @ObservedObject var camera: CameraController
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            HStack {
                VStack(alignment: .leading, spacing: 7) {
                    Text(tightPunct(model.activeActivity == .flyingBird ? "准备好，带小鸟起飞。" : "准备好，走进\(model.selectedCity.name)。", size: 28)).font(Typo.title)
                    Text(model.activeProfile.framing).foregroundStyle(Color.muted)
                    if model.activeActivity == .flyingBird {
                        Text("\(model.birdLevel.city) · \(model.birdDifficulty.title) · \(model.birdDifficulty.rules) · \(model.birdCollection.title)").font(.callout)
                    }
                }
                Spacer()
                Button("返回旅程") { model.navigate(.journey) }.font(.callout)
            }
            HStack(alignment: .top, spacing: 26) {
                VStack(spacing: 15) {
                    CameraFeed(camera: camera).frame(maxWidth: .infinity, maxHeight: .infinity)
                        .clipShape(RoundedRectangle(cornerRadius: Radius.panel))
                    HStack(spacing: 10) {
                        Image(systemName: model.canStartCamera ? "checkmark.circle.fill" : "viewfinder")
                            .foregroundStyle(model.canStartCamera ? Color.success : Color.lilac)
                        Text(camera.running ? model.interpreter.hint : model.cameraFraming + "，听到倒数后自动出发").font(.callout)
                        Spacer()
                        if camera.running { Button("重新校准") { model.recalibrate() }.font(.caption).foregroundStyle(Color.lilac) }
                    }
                    ProgressView(value: model.interpreter.calibrationProgress).tint(Color.lilac)
                    if model.ready.armed {
                        HStack {
                            Text(model.ready.seconds.map(String.init) ?? "请就位").font(Typo.countdown).monospacedDigit()
                            Text(model.countdownTitle).font(.headline)
                            Spacer(); Button("取消自动开始") { model.cancelReady() }
                        }.padding(16).background(Color.lilac.opacity(0.1),in:RoundedRectangle(cornerRadius: Radius.card))
                    }
                }
                ScrollView { VStack(alignment: .leading, spacing: 17) {
                    if model.activeActivity == .flyingBird {
                        Label("头部控制 · 无需肩膀入镜", systemImage: "face.smiling").font(.callout)
                    } else {
                        Picker("识别范围",selection:Binding(get:{model.trackingProfile},set:{model.setTrackingProfile($0)})) {
                            ForEach([TrackingProfile.upperBody, .fullBody],id:\.self) { Text($0.title).tag($0) }
                        }.pickerStyle(.segmented).disabled(model.engine.isActive)
                    }
                    Text("选择相机").font(.system(size: 19, weight: .semibold))
                    Text("本地摄像头优先，也可以使用 iPhone。").font(.system(size: 12)).foregroundStyle(Color.muted)
                    if camera.devices.isEmpty {
                        Label("未发现系统摄像头 · 可连接下方手机 App", systemImage: "iphone").font(.callout).padding(.vertical, 9)
                    } else {
                        ForEach(camera.devices) { device in
                            Button { camera.select(device.id); model.recalibrate() } label: {
                                HStack(spacing: 11) {
                                    Image(systemName: device.isPhone ? "iphone" : "video")
                                    VStack(alignment: .leading, spacing: 3) {
                                        Text(device.name).font(.system(size: 13, weight: .medium)).lineLimit(2)
                                        Text(device.isPhone ? "连续互通相机" : "本地摄像头 · 优先").font(.system(size: 10)).foregroundStyle(Color.muted)
                                    }
                                    Spacer()
                                    Image(systemName: camera.selectedID == device.id ? "checkmark.circle.fill" : "circle").foregroundStyle(Color.lilac)
                                }.padding(13).background(camera.selectedID == device.id ? Color.lilac.opacity(0.09) : Color.white, in: RoundedRectangle(cornerRadius: 10))
                            }
                        }
                    }
                    HStack {
                        Button("刷新设备") { camera.refresh() }.foregroundStyle(Color.lilac)
                        Spacer()
                        if camera.running || camera.connecting { Button("关闭相机") { model.cancelReady(); camera.disconnect() } }
                    }.font(.system(size: 12))
                    if !camera.running {
                        PrimaryButton(title: camera.connecting ? "正在连接…" : (camera.devices.isEmpty ? "查找可用相机与 iPhone" : "连接所选相机"), symbol: "video", disabled: camera.connecting) { camera.connect() }
                    }
                    Text(camera.status).font(.system(size: 12)).foregroundStyle(camera.denied ? Color.caution : Color.muted).fixedSize(horizontal: false, vertical: true)
                    if camera.denied { Button("打开相机隐私设置") { camera.openPrivacySettings() }.foregroundStyle(Color.lilac) }
                    PhoneLinkPanel(camera: camera, link: camera.phoneLink)
                    if camera.running {
                        Divider()
                        if !camera.remoteMode {
                            Toggle("背景虚化", isOn: Binding(get: { camera.blurBackground }, set: { camera.setBackgroundBlur($0) }))
                                .toggleStyle(.switch).font(.system(size: 13))
                            Text("默认开启 · 动作识别使用原始画面").font(.system(size: 11)).foregroundStyle(Color.muted)
                        }
                        Text(model.activeProfile == .head ? "脸部取景" : model.activeProfile == .upperBody ? "近距离取景" : "全身取景").font(.system(size: 16, weight: .semibold))
                        Text("原始画面 \(camera.sourceDimensions) · 完整显示，无额外裁切")
                            .font(.system(size: 11)).foregroundStyle(Color.muted)
                        if !camera.remoteMode { Button {
                            model.recalibrate(); camera.useFixedFraming()
                        } label: {
                            Label(camera.centerStageEnabled ? "关闭人物居中，固定取景" : "固定取景 · 人物居中已关闭", systemImage: "viewfinder")
                                .font(.system(size: 12, weight: .medium)).padding(12)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(Color.lilac.opacity(0.10), in: RoundedRectangle(cornerRadius: 10))
                        }
                        Button {
                            model.recalibrate(); camera.openFramingControls()
                        } label: {
                            Label("系统镜头与广角设置…", systemImage: "slider.horizontal.3")
                                .font(.system(size: 12, weight: .medium)).foregroundStyle(Color.lilac)
                        }
                        }
                        Text(camera.remoteMode ? "在 iPhone 跃境 App 选择镜头：前置使用最大可用视野；后置支持超广角时可选 0.5×。切换后自动重新校准。" : camera.selectedIsPhone ? "连续互通当前提供后置相机。打开系统设置后，在可用时选择 0.5× 或将缩放拖到最小；调整完成请重新校准。" : "可在系统视频设置中调整设备支持的取景选项；调整完成请重新校准。")
                            .font(.system(size: 12)).foregroundStyle(Color.muted).fixedSize(horizontal: false, vertical: true)
                    }
                    Divider()
                    Text("也可使用系统连续互通相机").font(.system(size: 14, weight: .semibold))
                    Text("1  Mac 与 iPhone 登录同一 Apple 账户，开启双重认证。\n\n2  iPhone 设置 → 通用 → 隔空播放与连续互通，开启连续互通相机。\n\n3  打开 Wi-Fi 和蓝牙，将 iPhone 靠近 Mac、横向固定并锁屏。也可以用 USB 连接并信任这台 Mac。")
                        .font(.system(size: 12)).foregroundStyle(Color.muted).fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 0)
                } }.frame(width: 285)
            }.frame(maxHeight: .infinity)
            Divider()
            HStack {
                Label(camera.remoteMode ? "画面仅在你的设备间传输 · 不录像 · 不经过云端" : "仅本机处理 · 不录像 · 不上传", systemImage: "lock.shield").font(.system(size: 12)).foregroundStyle(Color.muted)
                Spacer()
                if model.engine.isActive {
                    PrimaryButton(title: "准备继续", disabled: model.ready.armed) { model.armCamera() }
                } else {
                    PrimaryButton(title: model.activeActivity == .flyingBird ? "开始头部飞行" : "开始旅程 · 无需后退", disabled: (model.activeActivity == .journey && !model.selectedUnlocked) || model.ready.armed) { model.armCamera() }
                }
            }
        }.padding(32)
    }
}

struct CameraFeed: View {
    @ObservedObject var camera: CameraController
    var compact = false
    var body: some View {
        GeometryReader { g in
            ZStack {
                Color.hex(0xE7E9E8)
                if let image = camera.preview {
                    let ratio = min(g.size.width / CGFloat(image.width), g.size.height / CGFloat(image.height))
                    let width = CGFloat(image.width) * ratio
                    let height = CGFloat(image.height) * ratio
                    ZStack {
                        Image(decorative: image, scale: 1).resizable().scaledToFit().scaleEffect(x: -1, y: 1)
                        if let frame = camera.frame { SkeletonView(frame: frame) }
                    }.frame(width: width, height: height)
                } else {
                    VStack(spacing: compact ? 8 : 16) {
                        Image(systemName: "figure.stand").font(.system(size: compact ? 30 : 74, weight: .ultraLight))
                        Text(camera.connecting ? "正在等待画面…" : "相机尚未连接").font(.system(size: compact ? 11 : 16, weight: .medium))
                        if !compact { Text("连接后，这里会显示你的实时镜像画面").font(.system(size: 12)) }
                    }.foregroundStyle(Color.muted)
                }
            }.frame(maxWidth: .infinity, maxHeight: .infinity)
        }.accessibilityLabel(camera.running ? "实时镜像与动作关键点" : "无相机画面")
    }
}
struct SkeletonView: View {
    var frame: PoseFrame
    private let edges: [(Joint, Joint)] = [(.leftShoulder,.rightShoulder),(.leftShoulder,.leftElbow),(.leftElbow,.leftWrist),(.rightShoulder,.rightElbow),(.rightElbow,.rightWrist),(.leftShoulder,.leftHip),(.rightShoulder,.rightHip),(.leftHip,.rightHip),(.leftHip,.leftKnee),(.leftKnee,.leftAnkle),(.rightHip,.rightKnee),(.rightKnee,.rightAnkle)]
    var body: some View {
        Canvas { ctx, size in
            for face in frame.heads ?? [] where face.isValid {
                let rect = CGRect(x: (face.x-face.width/2)*size.width, y: (1-face.y-face.height/2)*size.height,
                                  width: face.width*size.width, height: face.height*size.height)
                ctx.stroke(Path(roundedRect: rect, cornerRadius: 8), with: .color(Color.lilac), lineWidth: 2)
            }
            func position(_ p: BodyPoint) -> CGPoint { CGPoint(x: p.x * size.width, y: (1 - p.y) * size.height) }
            for (a,b) in edges {
                if let p = frame.points[a], let q = frame.points[b], p.confidence >= 0.4, q.confidence >= 0.4 {
                    var path = Path(); path.move(to: position(p)); path.addLine(to: position(q))
                    ctx.stroke(path, with: .color(.white.opacity(0.9)), style: StrokeStyle(lineWidth: 2, lineCap: .round))
                }
            }
            for p in frame.points.values where p.confidence >= 0.4 {
                let xy = position(p); ctx.fill(Path(ellipseIn: CGRect(x: xy.x-3, y: xy.y-3, width: 6, height: 6)), with: .color(Color.lilac))
            }
        }
    }
}

struct ExpeditionView: View {
    @ObservedObject var model: GameModel
    @ObservedObject var camera: CameraController
    var body: some View {
        ZStack {
            SpriteView(scene: model.scene, isPaused: model.engine.state != .playing, preferredFramesPerSecond: 30)
                .clipped()
                .ignoresSafeArea()
            VStack(spacing: 0) {
                gameHeader
                if model.engine.isCoinRun && !model.engine.isRestBreak {
                    ImmersiveWorkoutCue(engine: model.engine, instruction: model.currentInstruction)
                        .frame(width: 280).padding(.leading, 56).padding(.top, 10)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                Spacer()
                HStack(alignment: .bottom, spacing: 20) {
                    VStack(alignment: .leading, spacing: 8) {
                        if model.engine.isFlyingBird { BirdLifeBadge(flight: model.engine.flight).padding(8).background(.regularMaterial, in: Capsule()) }
                        if !model.engine.isSlowJog && !model.engine.isCoinRun {
                            ImmersiveWorkoutCue(engine: model.engine, instruction: model.currentInstruction)
                        }
                        if model.engine.mode == .keyboard && !model.engine.isSlowJog {
                            Text(keyboardHint).font(.system(size: 11, weight: .medium)).foregroundStyle(.white)
                                .padding(.horizontal, 12).padding(.vertical, 7).background(.black.opacity(0.38), in: Capsule())
                        }
                    }.frame(width: 410).opacity(model.engine.isRestBreak ? 0 : 1)
                    Spacer()
                    if model.engine.mode == .camera && !model.engine.isRestBreak && model.engine.state != .finished {
                        CameraFeed(camera: camera, compact: true).frame(width: 168, height: 112)
                            .clipShape(RoundedRectangle(cornerRadius: Radius.card))
                            .overlay(alignment: .topLeading) {
                                Text("实时镜头").font(.system(size: 10, weight: .medium)).foregroundStyle(.white)
                                    .padding(6).background(.black.opacity(0.4), in: Capsule()).padding(6)
                            }
                            .overlay(RoundedRectangle(cornerRadius: Radius.card).stroke(.white.opacity(0.65), lineWidth: 1))
                            .accessibilityLabel("实时相机小窗，检查自己是否在画面内")
                    }
                }
            }.padding(.horizontal, 24).padding(.top, 16).padding(.bottom, 20)
            if model.engine.state == .paused || model.engine.state == .trackingLost { pauseOverlay }
            if model.engine.state == .resting { restOverlay }
            if model.engine.state == .finished { finishOverlay }
        }
    }
    private var gameHeader: some View {
        HStack(alignment: .top, spacing: 12) {
            ImmersiveIconButton(symbol: "chevron.left", label: "结束本次活动") { model.pause(); model.showQuitConfirmation = true }
            ImmersiveJourneyHeader(engine: model.engine, title: model.engine.activity != .journey ? model.engine.activity.title : model.selectedCity.name, time: model.formattedTime)
                .frame(width: 280)
            Spacer()
            ImmersiveIconButton(symbol: model.soundEnabled ? "speaker.wave.2" : "speaker.slash", label: "切换提示音") { model.soundEnabled.toggle() }
            if model.engine.activity == .journey {
                ImmersiveIconButton(symbol: "questionmark", label: "查看动作与玩法") { model.pause(); model.showGuide = true }
            }
            Menu {
                Button("选择相机 / 调整取景") { model.pause(); model.screen = .camera }
                Button("查看活动记录") { model.navigate(.journal) }
                Button("返回城市旅程") { model.navigate(.journey) }
            } label: {
                Image(systemName: "ellipsis").font(.system(size: 17, weight: .semibold)).foregroundStyle(.white)
                    .frame(width: 44, height: 44).background(.black.opacity(0.35), in: Circle())
            }.menuStyle(.borderlessButton).fixedSize().accessibilityLabel("更多操作")
            ImmersiveIconButton(symbol: "pause.fill", label: "暂停 · Esc") { model.pause() }
        }
    }
    private func stat(_ value: String, _ label: String) -> some View {
        VStack(spacing: 3) { Text(value).font(.system(size: 20, weight: .medium, design: .rounded)).monospacedDigit(); Text(label).font(.system(size: 10)).foregroundStyle(Color.muted) }.frame(minWidth: 65)
    }
    private var keyboardHint: String {
        if model.engine.isSlowJog { return "键盘试玩 · Esc 暂停" }
        if model.engine.isFlyingBird { return "↑ / ↓ 调高度 · 空格回中 · Esc 暂停" }
        if model.engine.isCoinRun { return "← / → 换道收集 · Esc 暂停" }
        if let move = model.engine.activeTrainingMove { return move.isHold ? "按住空格保持 · 松开休息 · Esc 暂停" : "空格完成一次 · Esc 暂停" }
        return "← / → 换道 · Q / E 交替动作 · Esc 暂停"
    }
    private func overlay<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        ZStack { Color.ink.opacity(0.25); VStack(spacing: 20, content: content).padding(35).frame(width: 500).background(Color.paper, in: RoundedRectangle(cornerRadius: Radius.sheet)).shadow(radius: 30) }
    }
    private var pauseOverlay: some View {
        overlay {
            if model.engine.isRestBreak {
                Text("休息已暂停").font(Typo.title)
                Text("放松肩膀，可以离开镜头。继续后只恢复休息倒计时，无需就位。")
                    .multilineTextAlignment(.center).foregroundStyle(Color.muted)
                PrimaryButton(title: "继续休息倒计时", symbol: "play.fill") { model.resume() }
            } else {
                Image(systemName: model.engine.state == .trackingLost ? "viewfinder" : "pause.circle").font(.system(size: 34)).foregroundStyle(Color.lilac)
                Text(model.engine.state == .trackingLost ? "等你回到画面里" : "活动暂停").font(Typo.title)
                Text(model.engine.state == .trackingLost ? "回到画面，坐好或站好，倒数后自动继续。" : "慢慢来，准备好再继续。").multilineTextAlignment(.center).foregroundStyle(Color.muted)
                if model.engine.mode == .camera {
                    if model.engine.state == .trackingLost {
                        Text(model.ready.seconds.map { "\($0)" } ?? model.cameraFraming).font(Typo.countdown)
                        Button("保持暂停") { model.pause() }
                    } else { PrimaryButton(title: "准备继续", symbol: "play.fill") { model.armCamera() } }
                } else { PrimaryButton(title: "继续\(model.engine.activity.title)", symbol: "play.fill") { model.resume() } }
                if model.engine.mode == .camera { Button("检查相机 / 重新校准") { model.pause(); model.screen = .camera }.foregroundStyle(Color.lilac) }
            }
            Button("结束本次活动") { model.pause(); model.showQuitConfirmation = true }.font(.callout).foregroundStyle(Color.muted)
        }
    }
    private var restOverlay: some View {
        overlay {
            Text(model.engine.isPickleball ? "歇一会儿，准备下一轮。" : "歇一会儿，看看风景。").font(Typo.title)
            Text("\(Int(ceil(model.engine.restRemaining)))").font(.system(size: 56, weight: .light, design: .rounded)).monospacedDigit()
            Text(model.engine.isSlowJog ? "下一段：第 \(model.engine.jogInterval+2)/\(model.engine.jogIntervals) 段" : model.engine.isPickleball ? "下一轮：第 \(min(3, model.engine.pickleballRound + 2)) / 3 轮" : "下一个路段：\(model.selectedCity.stops[min(3, model.engine.stage.rawValue + 1)])").foregroundStyle(Color.muted)
            Text("放松肩膀，可以离开镜头休息，无需保持入镜。")
                .font(.callout).foregroundStyle(Color.muted).multilineTextAlignment(.center)
            if model.engine.mode == .camera {
                Text("休息结束后，回到镜头前重新就位，听到倒数再继续。")
                    .font(.caption).foregroundStyle(Color.muted).multilineTextAlignment(.center)
            }
            if !model.engine.isSlowJog { PrimaryButton(title: "准备好了，继续") { model.engine.continueAfterRest() } }
            Button("多休息一会儿") { model.pause() }.foregroundStyle(Color.muted)
        }
    }
    private var finishOverlay: some View {
        overlay {
            Image(systemName: model.engine.isFlyingBird && model.engine.flight.failed ? "arrow.counterclockwise.circle" : "checkmark.seal").font(.system(size: 38)).foregroundStyle(Color.lilac)
            if model.engine.isFlyingBird {
                Text(model.engine.flight.failed ? "这次没飞到终点" : "抵达，\(model.engine.flight.level.city)。").font(Typo.title)
                Text(model.engine.flight.difficulty.title + " · " + model.engine.flight.collection.title).font(.callout)
                Text(String(repeating: "★", count: model.engine.flight.stars) + String(repeating: "☆", count: 3 - model.engine.flight.stars)).font(.system(size: 28)).foregroundStyle(Color.caution)
                HStack(spacing: 24) {
                    stat("\(model.engine.flight.passed) / \(model.engine.flight.total)", "成功穿越")
                    stat("\(model.engine.bestCombo)", "最佳连续")
                    stat("\(model.engine.score)", "总分")
                }
                Text("收集 \(model.engine.flight.foodCount) 件小物 · 拾取积分 \(model.engine.flight.foodScore)").font(.callout)
                Text(model.engine.flight.failed ? "生命用完了。可以再试一次，或回首页改为练习难度。" : "运动与试玩成绩分别保存。").font(.caption).foregroundStyle(Color.muted)
                HStack {
                    PrimaryButton(title: "再飞一次", symbol: "arrow.counterclockwise") { model.retryBird() }
                    if model.engine.flight.completedLevel, let next = model.engine.flight.level.next {
                        PrimaryButton(title: "下一站 · \(next.city)") { model.retryBird(next: true) }
                    }
                }
            } else if model.engine.isPickleball {
                Text("匹克球练习完成").font(Typo.title)
                Text(model.engine.mode == .camera ? "三轮回击练习完成" : "三轮键盘试玩完成")
                    .font(.callout).foregroundStyle(Color.muted)
                HStack(spacing: 24) {
                    stat("\(model.engine.pickleballHits)", "累计回击")
                    stat("\(model.engine.score)", "总分")
                    stat(model.formattedTime, "活动时间")
                }
                Text("本次练习已记入活动记录。").font(.caption).foregroundStyle(Color.muted)
            } else {
                Text("抵达，\(model.selectedCity.name)。").font(Typo.title)
                Text(model.engine.mode == .camera ? "本次运动已完成，进度已记入活动记录。" : "键盘试玩完成 · 试玩记录已保存")
                    .font(.callout).foregroundStyle(Color.muted)
                HStack(spacing: 24) {
                    stat("\(model.engine.score)", "旅程积分")
                    stat(model.formattedTime, "活动时间")
                    stat("\(model.engine.trainingTotalRepetitions)", "完整动作")
                    stat("\(Int(model.engine.trainingSeconds.rounded())) 秒", "有效舒展")
                }
                if model.engine.journeyStyle == .classic {
                    Label("收集 \(model.engine.coins) 个小物 · 跑道 \(model.engine.runner.distance) m", systemImage: "circle.fill")
                        .font(.callout).foregroundStyle(Color.lilac)
                }
            }
            if let error = model.archiveError { Text(error).font(.caption).foregroundStyle(Color.caution) }
            PrimaryButton(title: "返回首页") { model.abandon() }
            Button("查看活动记录") { model.navigate(.journal) }.foregroundStyle(Color.lilac)
        }
    }
}

struct JournalView: View {
    @ObservedObject var model: GameModel
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 25) {
                Text("活动记录").font(Typo.display)
                Text("记录每次运动的时间、动作和进度。试玩单独记录。").foregroundStyle(Color.muted)
                Text("最近的活动").font(.title3.bold())
                if model.archive.runs.isEmpty {
                    Text("还没有活动记录。试试头部飞鸟或城市旅程。").foregroundStyle(Color.muted).padding(.vertical, 20)
                }
                ForEach(model.archive.runs.prefix(15)) { run in
                    HStack {
                        Text((run.activity ?? .journey) != .journey ? run.activity!.title : (City.all.first(where: { $0.id == (run.cityID ?? "istanbul") })?.name ?? "城市旅程")).frame(width: 140, alignment: .leading)
                        Text(run.mode == .camera ? (run.trackingProfile ?? .fullBody).recordTitle : "键盘试玩").font(.caption).padding(7).background(Color.lilac.opacity(0.08), in: Capsule())
                        Text(run.date, style: .date).foregroundStyle(Color.muted)
                        Spacer()
                        if run.activity == .flyingBird {
                            Text("\(run.birdLevel?.city ?? "飞鸟") · \(run.birdDifficulty?.title ?? "旧版") · \(run.flightStars ?? 0)★ · \(run.flightFoodCount ?? 0) 件").foregroundStyle(Color.lilac)
                        } else if run.activity == .pickleball {
                            if let returns = run.returns { Text("\(returns) 次回击").foregroundStyle(Color.lilac) }
                        } else {
                            if let coins = run.coins { Text("\(coins) 小物").foregroundStyle(Color.lilac) }
                            if let counts = run.trainingCounts {
                                Text("\(counts.values.reduce(0,+)) 次动作 · \(Int((run.trainingSeconds ?? 0).rounded())) 秒舒展")
                            } else { Text("\(run.steps) 次交替动作") }
                        }
                        Text("\(run.score) 分 · \(Int(run.seconds)/60)分\(Int(run.seconds)%60)秒").monospacedDigit()
                    }.font(.callout).padding(.vertical, 9)
                }
                if let error = model.archiveError { Text(error).foregroundStyle(Color.caution) }
            }.padding(35)
        }
    }
}

struct PhoneLinkPanel: View {
    @ObservedObject var camera: CameraController
    @ObservedObject var link: CameraLink
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Divider()
            Text("连接 iPhone 跃境 App").font(.system(size: 14, weight: .semibold))
            Text("支持手机前置与广角 · 两台设备开启 Wi-Fi 与本地网络权限").font(.system(size: 11)).foregroundStyle(Color.muted)
            Text("手机打开跃境 → 连接 Mac → 等待 Mac 连接，保持前台、不锁屏。发现后点击设备名称，并在手机上允许连接。")
                .font(.system(size: 12)).foregroundStyle(Color.muted).fixedSize(horizontal: false, vertical: true)
            Button("本地网络权限设置…") { camera.openNetworkSettings() }.font(.system(size: 11)).foregroundStyle(Color.lilac)
            Text(link.status).font(.system(size: 12)).foregroundStyle(Color.muted).fixedSize(horizontal: false, vertical: true)
            if !link.active {
                Button("查找手机 App") { camera.beginPhoneSearch() }.foregroundStyle(Color.lilac)
            } else {
                ForEach(link.peers) { peer in
                    Button { camera.connectPhone(peer) } label: {
                        Label(peer.name, systemImage: "iphone").font(.system(size: 13)).foregroundStyle(Color.lilac)
                    }.disabled(link.connectedName != nil || link.connecting)
                }
                Button("重新查找") { camera.beginPhoneSearch() }.font(.system(size: 12))
                Button("停止手机连接") { camera.disconnect() }.font(.system(size: 12))
            }
        }
    }
}
