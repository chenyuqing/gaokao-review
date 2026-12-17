import SwiftUI
import SpriteKit
import QuestCore
import QuestLink

struct PhoneRoot: View {
    @ObservedObject var model: PhoneGameModel
    @ObservedObject private var castLink = PhoneCast.shared.link
    var body: some View {
        TabView(selection: $model.page) {
            PhoneJourney(model: model).tabItem { Label("旅程", systemImage: "globe.europe.africa") }.tag(PhoneGameModel.Page.journey)
            PhoneCameraPage(model: model, camera: model.camera).tabItem { Label("相机", systemImage: "camera") }.tag(PhoneGameModel.Page.camera)
            PhonePlay(model: model).tabItem { Label("闯关", systemImage: "figure.run") }.tag(PhoneGameModel.Page.game)
            PhoneHistory(model: model).tabItem { Label("记录", systemImage: "clock.arrow.circlepath") }.tag(PhoneGameModel.Page.history)
            PhoneRelay(model: model, camera: model.camera, link: model.camera.link).tabItem { Label("投屏", systemImage: "tv") }.tag(PhoneGameModel.Page.relay)
        }.tint(Color.lilac).foregroundStyle(Color.ink)
            .sheet(isPresented: $model.showGuide) {
                MotionGuideSheet(profile: model.activeProfile,
                                 journeyStyle: model.engine.isActive ? model.engine.journeyStyle : model.journeyStyle,
                                 initialLesson: model.engine.isActive
                                     ? MotionLesson.current(in: model.engine)
                                     : model.launchGuideLesson ?? MotionLesson.current(in: model.engine),
                                 pausedRun: model.engine.isActive) {
                    model.showGuide = false
                }.presentationDragIndicator(.visible)
            }
            .sheet(isPresented: $model.showBirdSetup) {
                BirdSetupView(level: $model.birdLevel, difficulty: $model.birdDifficulty,
                              avatar: $model.birdAvatar, collection: $model.birdCollection,
                              archive: model.archive, launch: model.launchBird)
            }
            .onChange(of: model.page) { old, new in
                if old == .game && new != .game && !(new == .camera && model.ready.armed) { model.pause() }
                if old == .camera && new != .camera && new != .game { model.cancelReady() }
                if old == .relay && new != .relay { model.camera.stopSharing() }
            }
            .alert("允许 Mac 接收游戏投屏？", isPresented: Binding(get: { PhoneCast.shared.link.invitationName != nil }, set: { _ in })) {
                Button("允许投屏") { PhoneCast.shared.link.answerInvitation(true) }
                Button("拒绝", role: .cancel) { PhoneCast.shared.link.answerInvitation(false) }
            } message: { Text("只向这台 Mac 显示游戏、进度和相机小窗。") }
            .task {
                if model.launchGuideLesson != nil { model.showGuide = true }
                if let city = model.launchCameraCity { model.choose(city); model.page = .camera; model.camera.connect() }
            }
    }
}
struct PhoneAction: View {
    var title: String
    var disabled = false
    var action: () -> Void
    var body: some View {
        Button(action: action) { Text(title).font(.system(size: 16, weight: .semibold)).frame(maxWidth: .infinity).padding(.vertical, 15).foregroundStyle(.white).background(disabled ? Color.muted : Color.ink, in: Capsule()) }.disabled(disabled)
    }
}
struct PhoneJourney: View {
    @ObservedObject var model: PhoneGameModel
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Text("下一站，动起来。").font(.system(size: 33, weight: .medium, design: .serif))
                    Text("六座城市，随时出发。选择你想去的一站。").font(.subheadline).foregroundStyle(Color.muted)
                    CityWorkoutOptions(cityID: model.city.id, intervals: $model.jogIntervals, music: $model.jogAudioEnabled, metronome: $model.metronomeEnabled, jumps: $model.includeJumps, recognition: $model.recognition).disabled(model.engine.isActive)
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 16) {
                            ForEach(Array(City.all.enumerated()), id: \.element.id) { index, city in
                                Button { model.choose(city) } label: {
                                    VStack(alignment: .leading, spacing: 0) {
                                        ZStack(alignment: .topLeading) {
                                            city.gradient
                                            Image(uiImage: Art.image("\(city.id)-card")).resizable().scaledToFill().frame(width: 250, height: 330).clipped()
                                                .mask(LinearGradient(colors: [.clear,.black,.black], startPoint: .top, endPoint: .bottom))
                                            VStack(alignment: .leading, spacing: 6) {
                                                Text(String(format:"%02d",index+1)).font(.caption)
                                                Text(city.name).font(.system(size: 27, weight: .medium, design: .serif))
                                                Text(city.english).font(.system(size: 18, design: .serif))
                                            }.padding(20)
                                        }.frame(height: 330)
                                        HStack {
                                            VStack(alignment: .leading, spacing: 5) {
                                                Text((CityTrainingPlan(cityID: city.id).title)).font(.headline)
                                                Text(CityTrainingPlan(cityID: city.id).subtitle).font(.caption).foregroundStyle(Color.muted)
                                            }
                                            Spacer()
                                            Image(systemName: "arrow.right")
                                        }.padding(16).background(Color.paper)
                                    }.frame(width: 250).clipShape(RoundedRectangle(cornerRadius: 18))
                                        .overlay(RoundedRectangle(cornerRadius: 18).stroke(model.city.id == city.id ? Color.lilac : Color.clear, lineWidth: 2))
                                }.buttonStyle(.plain)
                            }
                        }.padding(3)
                    }
                    VStack(alignment: .leading, spacing: 12) {
                        Label("Flying Bird 飞鸟", systemImage: "bird.fill").font(.title3.bold())
                        Text("只需脸部入镜，上下轻移头部即可飞行。选择 3 位旅伴、5 座城市，沿途收集零食、红包与海岸小物。")
                            .font(.callout).foregroundStyle(Color.muted)
                        if model.engine.isActive {
                            PhoneAction(title: "返回\(model.engine.activity.title)") { model.page = .game }
                        } else {
                            PhoneAction(title: "选择旅伴与关卡") { model.openBirdSetup() }
                        }
                    }.padding(16).background(Color.green.opacity(0.07), in: RoundedRectangle(cornerRadius: 16))
                    Picker("节奏", selection: $model.intensity) { ForEach(Intensity.allCases, id: \.self) { Text($0.title).tag($0) } }.pickerStyle(.segmented)
                    Text("先选择城市。站姿真人训练请让肩与髋入镜，腿部动作需拍到双腿；后置0.5×可扩大取景。").font(.callout).foregroundStyle(Color.muted)
                    Text(model.journeyStyle == .training
                         ? "第一站：\(CityTrainingPlan(cityID: model.city.id, profile: model.trackingProfile).sections[0])，跟着示范开始。"
                         : "第一站：脸部或上半身左右轻移，换道收集小物。")
                        .font(.callout).foregroundStyle(Color.muted)
                    if model.engine.isActive { PhoneAction(title: "返回\(model.engine.activity.title)") { model.page = .game } }
                    else {
                        PhoneAction(title: "开始旅程 · \(model.city.name)", disabled: !model.archive.isUnlocked(model.city.id, order: City.all.map(\.id))) { model.chooseActivity(.journey); model.armCamera() }
                        Button("先用触屏试玩 →") { model.chooseActivity(.journey); model.start(.keyboard) }.frame(maxWidth: .infinity).font(.callout)
                    }
                }.padding(22)
            }.background(Color.paper).navigationTitle("跃境").navigationBarTitleDisplayMode(.inline)
                .toolbar { if model.activeActivity == .journey { Button("动作示范") { model.pause(); model.showGuide = true } } }
        }
    }
}
struct PhonePreview: View {
    @ObservedObject var camera: PhoneCamera
    var body: some View {
        GeometryReader { g in
            ZStack {
                Color.hex(0xE7E9E8)
                if let image = camera.preview {
                    let scale = min(g.size.width/CGFloat(image.width), g.size.height/CGFloat(image.height))
                    ZStack {
                        Image(decorative: image, scale: 1).resizable().scaledToFit().scaleEffect(x: -1, y: 1)
                        if let frame = camera.pose { PhoneSkeleton(frame: frame) }
                    }.frame(width: CGFloat(image.width)*scale, height: CGFloat(image.height)*scale)
                } else {
                    VStack(spacing: 14) { Image(systemName:"figure.stand").font(.system(size: 55, weight: .light)); Text(camera.connecting ? "正在启用相机…" : "脸部或一侧肩膀入镜即可").font(.callout) }.foregroundStyle(Color.muted)
                }
            }.frame(maxWidth: .infinity, maxHeight: .infinity)
        }.clipShape(RoundedRectangle(cornerRadius: 18))
    }
}
struct PhoneSkeleton: View {
    let frame: PoseFrame
    var body: some View {
        Canvas { c,s in
            for face in frame.heads ?? [] where face.isValid {
                let rect = CGRect(x: (face.x-face.width/2)*s.width, y: (1-face.y-face.height/2)*s.height,
                                  width: face.width*s.width, height: face.height*s.height)
                c.stroke(Path(roundedRect: rect, cornerRadius: 8), with: .color(Color.lilac), lineWidth: 2)
            }
            let edges: [(Joint,Joint)] = [(.leftShoulder,.rightShoulder),(.leftShoulder,.leftElbow),(.leftElbow,.leftWrist),(.rightShoulder,.rightElbow),(.rightElbow,.rightWrist),(.leftShoulder,.leftHip),(.rightShoulder,.rightHip),(.leftHip,.rightHip),(.leftHip,.leftKnee),(.leftKnee,.leftAnkle),(.rightHip,.rightKnee),(.rightKnee,.rightAnkle)]
            for (a,b) in edges {
                if let p=frame.points[a], let q=frame.points[b], p.confidence>=0.4, q.confidence>=0.4 {
                    var line=Path();line.move(to:CGPoint(x:p.x*s.width,y:(1-p.y)*s.height));line.addLine(to:CGPoint(x:q.x*s.width,y:(1-q.y)*s.height));c.stroke(line,with:.color(.white),lineWidth:2)
                }
            }
            for p in frame.points.values where p.confidence>=0.4 { c.fill(Path(ellipseIn:CGRect(x:p.x*s.width-3,y:(1-p.y)*s.height-3,width:6,height:6)),with:.color(Color.lilac)) }
        }
    }
}
struct PhoneLensControls: View {
    @ObservedObject var camera: PhoneCamera
    var body: some View {
        VStack(spacing: 12) {
            if !camera.lenses.isEmpty {
                ForEach(camera.lenses) { lens in
                    Button { camera.select(lens.id) } label: {
                        HStack {
                            Text(lens.title)
                            Spacer()
                            Image(systemName: camera.selectedID == lens.id ? "checkmark.circle.fill" : "circle")
                        }.font(.callout).padding(12).frame(maxWidth: .infinity)
                            .background(Color.lilac.opacity(camera.selectedID == lens.id ? 0.16 : 0.06), in: RoundedRectangle(cornerRadius: 10))
                    }.buttonStyle(.plain).accessibilityAddTraits(camera.selectedID == lens.id ? .isSelected : [])
                }
            }
            Text("\(camera.lensGuidance)。前置用于看屏幕近距离玩；后置 0.5×用于更宽取景。预览完整显示画面，留白不会裁掉身体。")
                .font(.caption).foregroundStyle(Color.muted).fixedSize(horizontal: false, vertical: true)
            Toggle("背景虚化", isOn: Binding(get: { camera.backgroundBlur }, set: { camera.setBlur($0) })).font(.callout)
            Text(camera.status).font(.caption).foregroundStyle(Color.muted).frame(maxWidth: .infinity, alignment: .leading)
            if !camera.running { PhoneAction(title: camera.connecting ? "正在连接…" : "启用相机", disabled: camera.connecting) { camera.connect() } }
            if camera.denied { Button("打开系统设置") { camera.openSettings() } }
        }
    }
}
struct PhoneCameraPage: View {
    @ObservedObject var model: PhoneGameModel
    @ObservedObject var camera: PhoneCamera
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if model.activeActivity == .flyingBird {
                        Label("头部控制 · 无需肩膀入镜", systemImage: "face.smiling").font(.headline)
                        Text("\(model.birdLevel.city) · \(model.birdDifficulty.title) · \(model.birdDifficulty.rules)").font(.callout)
                    } else {
                        Picker("识别范围",selection:Binding(get:{model.trackingProfile},set:{model.setTrackingProfile($0)})) {
                            ForEach([TrackingProfile.upperBody, .fullBody],id:\.self) { Text($0.title).tag($0) }
                        }.pickerStyle(.segmented).disabled(model.engine.isActive)
                    }
                    Text(model.activeProfile.framing).font(.callout)
                    PhonePreview(camera: camera).frame(height: 270)
                        .overlay(alignment:.top) {
                            if model.ready.armed { Text(model.ready.seconds.map { "\($0)" } ?? model.cameraFraming).font(.system(size:40,weight:.bold,design:.rounded)).padding(12).background(.regularMaterial,in:RoundedRectangle(cornerRadius:15)).padding(12) }
                        }
                    PhoneLensControls(camera: camera)
                    Text(camera.running ? model.interpreter.hint : camera.status).font(.system(size:22,weight:.semibold))
                    ProgressView(value: model.interpreter.calibrationProgress).tint(Color.lilac)
                    HStack { Button(camera.running ? "重启相机" : "启用相机") { model.restartCamera() }; Spacer(); Button("重新校准") { model.recalibrate() }; if camera.running { Button("关闭相机") { model.cancelReady(); camera.stop() } } }.font(.caption)
                    if model.ready.armed {
                        VStack(spacing: 10) {
                            Text(model.ready.seconds.map(String.init) ?? "请就位").font(.system(size: 56, weight: .medium, design: .rounded)).monospacedDigit()
                            Text(model.countdownTitle).font(.headline)
                            Text("只需留在画面中央，听语音倒数。无需再碰手机。").font(.callout)
                            Button("取消自动开始") { model.cancelReady() }
                        }.frame(maxWidth:.infinity).padding(18).background(Color.lilac.opacity(0.10),in:RoundedRectangle(cornerRadius:18))
                    } else {
                        PhoneAction(title:model.engine.isActive ? "准备继续" : (model.activeActivity == .flyingBird ? "开始头部飞行" : "启用相机并开始旅程"), disabled: model.activeActivity == .journey && !model.unlocked && !model.engine.isActive) { model.armCamera() }
                    }
                    Toggle("语音引导与倒数",isOn:$model.voiceEnabled).font(.callout)
                    Text("画面在手机本机处理。背景虚化只用于预览，动作识别使用原始画面。相机不录制、不上传。").font(.caption).foregroundStyle(Color.muted)
                }.padding(20)
            }.background(Color.paper).navigationTitle(model.activeActivity == .flyingBird ? "准备头部飞行" : "准备好，走进\(model.city.name)").navigationBarTitleDisplayMode(.inline)
                .onAppear { model.cameraPageAppeared() }
                .toolbar { if model.activeActivity == .journey { Button("动作示范") { model.pause(); model.showGuide = true } } }
        }
    }
}
struct PhonePlay: View {
    @ObservedObject var model: PhoneGameModel
    @State private var confirmLeave = false
    var body: some View {
        ZStack {
            if model.engine.state == .ready {
                Color.paper
                VStack(spacing: 18) { Image(systemName: "figure.walk").font(.largeTitle); Text("选择飞鸟或城市旅程").font(.title3); PhoneAction(title: "选择活动") { model.page = .journey } }.padding(30)
            } else {
                SpriteView(scene: model.scene, isPaused: model.engine.state != .playing, preferredFramesPerSecond: 30)
                    .clipped().ignoresSafeArea()
                VStack(spacing: 0) {
                    HStack(alignment: .top, spacing: 8) {
                        ImmersiveIconButton(symbol: "chevron.left", label: "结束本次活动") { model.pause(); confirmLeave = true }
                        ImmersiveJourneyHeader(engine: model.engine, title: model.engine.activity != .journey ? model.engine.activity.title : model.city.name, time: model.time, compact: true)
                        ImmersiveIconButton(symbol: "pause.fill", label: "暂停") { model.pause() }
                    }
                    HStack(spacing: 8) {
                        if model.engine.isFlyingBird { BirdLifeBadge(flight: model.engine.flight).padding(8).background(.regularMaterial, in: Capsule()) }
                        if model.engine.isCoinRun && !model.engine.isRestBreak {
                            ImmersiveWorkoutCue(engine: model.engine, instruction: model.currentInstruction, compact: true)
                                .frame(maxWidth: 248)
                        }
                        Spacer()
                        Menu {
                            Button("投屏到 Mac 或电视", systemImage: "airplay.video") { model.pause(); model.page = .relay }
                            Button("选择相机 / 调整取景", systemImage: "camera") { model.pause(); model.page = .camera }
                            if model.engine.activity == .journey {
                                Button("查看动作与玩法", systemImage: "questionmark.circle") { model.pause(); model.showGuide = true }
                            }
                        } label: {
                            Image(systemName: "ellipsis").font(.system(size: 17, weight: .semibold)).foregroundStyle(.white)
                                .frame(width: 44, height: 44).background(.black.opacity(0.35), in: Circle())
                        }.accessibilityLabel("相机、投屏与玩法")
                    }.padding(.top, 8)
                    Spacer(minLength: 0)
                    if !model.engine.isRestBreak && model.engine.state != .finished {
                        HStack(alignment: .bottom, spacing: 10) {
                            if model.engine.isSlowJog || model.engine.isCoinRun {
                                Spacer(minLength: 0)
                            } else {
                                ImmersiveWorkoutCue(engine: model.engine, instruction: model.currentInstruction, compact: true)
                            }
                            if model.engine.mode == .camera {
                                PhonePreview(camera: model.camera).frame(width: 84, height: 112)
                                    .clipShape(RoundedRectangle(cornerRadius: 14))
                                    .overlay(alignment: .topLeading) {
                                        Text("实时镜头").font(.system(size: 9, weight: .medium)).foregroundStyle(.white)
                                            .padding(5).background(.black.opacity(0.4), in: Capsule()).padding(4)
                                    }
                                    .overlay(RoundedRectangle(cornerRadius: 14).stroke(.white.opacity(0.65), lineWidth: 1))
                                    .accessibilityLabel("实时相机小窗，检查自己是否在画面内")
                            }
                        }
                        if model.engine.mode == .keyboard && !model.engine.isSlowJog {
                            touchControls.padding(10).background(.black.opacity(0.45), in: RoundedRectangle(cornerRadius: 16))
                                .foregroundStyle(.white).padding(.top, 8)
                        }
                    }
                }.padding(.horizontal, 14).padding(.top, 8).padding(.bottom, 12)
                if [.paused, .trackingLost, .resting, .finished].contains(model.engine.state) { overlay }
            }
        }
        .toolbar(model.engine.state == .ready ? .visible : .hidden, for: .tabBar)
        .alert("结束本次活动？", isPresented: $confirmLeave) {
            Button("继续", role: .cancel) {}
            Button("离开", role: .destructive) { model.leave() }
        } message: { Text("当前进度不会保存。已保存的活动记录会保留。") }
    }
    @ViewBuilder private var touchControls: some View {
        if model.engine.isFlyingBird {
            HStack {
                Text("低").font(.caption)
                Slider(value: Binding(get: { model.engine.control.flightHeight ?? 0.5 }, set: { model.fly(to: $0) }), in: 0.10...0.90)
                    .accessibilityLabel("飞鸟高度").disabled(model.engine.state != .playing)
                Text("高").font(.caption)
            }
        } else if let move = model.engine.activeTrainingMove {
            Button(move.isHold ? (model.engine.control.training?.holding == true ? "放下休息" : "开始保持") : "完成一次 · 触屏试玩") { model.trainingAction() }
                .frame(maxWidth: .infinity, minHeight: 44).disabled(model.engine.warmingUp || model.engine.state != .playing)
        } else {
            VStack(spacing: 6) {
                HStack {
                    laneButton("左", lane: -1); laneButton("中", lane: 0); laneButton("右", lane: 1)
                    if !model.engine.isCoinRun && !model.engine.isPickleball {
                        Button(model.engine.control.ducking ? "复位" : model.activeProfile.holdLabel) { model.duck() }.frame(minHeight: 44)
                    }
                }
                if model.engine.isPickleball {
                    Button("挥拍") { model.swing() }.frame(maxWidth: .infinity, minHeight: 44)
                        .disabled(model.engine.state != .playing || model.engine.warmingUp || !model.engine.pickleball.isBallVisible)
                } else if !model.engine.isCoinRun {
                    HStack {
                        Button(model.activeProfile == .upperBody ? "左手" : "左膝") { model.step(true) }
                        Spacer()
                        Text("触屏试玩").font(.caption)
                        Spacer()
                        Button(model.activeProfile == .upperBody ? "右手" : "右膝") { model.step(false) }
                    }.frame(minHeight: 44)
                }
            }
        }
    }
    private func laneButton(_ title: String, lane: Int) -> some View {
        Button { model.lane(lane) } label: {
            Text(title).frame(maxWidth: .infinity).frame(minHeight: 44)
                .background(Color.lilac.opacity(model.engine.control.lane == lane ? 0.2 : 0.06), in: RoundedRectangle(cornerRadius: 10))
        }.accessibilityLabel("\(title)跑道")
            .accessibilityAddTraits(model.engine.control.lane == lane ? .isSelected : [])
    }
    private var overlay: some View {
        ZStack {
            Color.ink.opacity(0.3)
            VStack(spacing:20) {
                if model.engine.state == .finished {
                    Image(systemName:model.engine.isFlyingBird && model.engine.flight.failed ? "arrow.counterclockwise.circle" : "checkmark.seal").font(.largeTitle).foregroundStyle(Color.lilac)
                    if model.engine.isFlyingBird {
                        Text(model.engine.flight.failed ? "这次没飞到终点" : "抵达，\(model.engine.flight.level.city)。").font(.system(size:26,weight:.medium,design:.serif))
                        Text(String(repeating:"★",count:model.engine.flight.stars)+String(repeating:"☆",count:3-model.engine.flight.stars)).font(.title).foregroundStyle(Color.orange)
                        Text("穿越 \(model.engine.flight.passed) / \(model.engine.flight.total) 道障碍\n\(model.engine.score) 分 · 收集 \(model.engine.flight.foodCount) 件小物")
                            .multilineTextAlignment(.center)
                        Text("\(model.engine.flight.difficulty.title) · \(model.engine.flight.collection.title) · 拾取 +\(model.engine.flight.foodScore) 分").font(.caption).foregroundStyle(Color.muted)
                        PhoneAction(title: "再飞一次") { model.retryBird() }
                        if model.engine.flight.completedLevel, let next = model.engine.flight.level.next {
                            Button("下一站 · \(next.city) →") { model.retryBird(next: true) }
                        }
                    } else if model.engine.isPickleball {
                        Text("匹克球练习完成").font(.system(size:28,weight:.medium,design:.serif))
                        Text(model.engine.mode == .camera ? "三轮回击练习完成" : "三轮触屏试玩完成").font(.callout)
                        Text("累计回击 \(model.engine.pickleballHits) 次 · \(model.engine.score) 分\n活动时间 \(model.time)").multilineTextAlignment(.center)
                        Text("本次练习已记入活动记录。").font(.caption).foregroundStyle(Color.muted)
                    } else {
                        Text("抵达，\(model.city.name)。").font(.system(size:28,weight:.medium,design:.serif))
                        Text(model.engine.mode == .camera ? "本次运动已完成" : "触屏试玩完成 · 试玩记录已保存").font(.callout)
                        Text("\(model.engine.score) 分 · \(model.time)\n完整动作 \(model.engine.trainingTotalRepetitions) 次 · 有效舒展 \(Int(model.engine.trainingSeconds.rounded())) 秒").multilineTextAlignment(.center)
                        if model.engine.journeyStyle == .classic {
                            Text("收集 \(model.engine.coins) 件小物 · 跑道 \(model.engine.runner.distance) m")
                                .font(.callout).foregroundStyle(Color.lilac)
                        }
                    }
                    if let error=model.error { Text(error).font(.caption).foregroundStyle(.orange) }
                    PhoneAction(title:"返回首页") { model.leave() }
                } else if model.engine.state == .resting {
                    Text(model.engine.isPickleball ? "歇一会儿，准备下一轮。" : "歇一会儿，看看风景。").font(.title2)
                    if model.engine.isPickleball {
                        Text("下一轮：第 \(min(3, model.engine.pickleballRound + 2)) / 3 轮").font(.callout).foregroundStyle(Color.muted)
                    }
                    Text("\(Int(ceil(model.engine.restRemaining)))").font(.system(size:50,design:.rounded)).monospacedDigit()
                    Text("放松肩膀，可以离开镜头休息，无需保持入镜。")
                        .font(.callout).foregroundStyle(Color.muted).multilineTextAlignment(.center)
                    if model.engine.mode == .camera {
                        Text("休息结束后，回到镜头前重新就位，听到倒数再继续。")
                            .font(.caption).foregroundStyle(Color.muted).multilineTextAlignment(.center)
                    }
                    if !model.engine.isSlowJog { PhoneAction(title:"准备好了，继续") { model.engine.continueAfterRest() } }
                    Button("多休息一会儿") { model.pause() }
                } else if model.engine.isRestBreak {
                    Text("休息已暂停").font(.title2)
                    Text("放松肩膀，可以离开镜头。继续后只恢复休息倒计时，无需就位。")
                        .font(.callout).foregroundStyle(Color.muted).multilineTextAlignment(.center)
                    PhoneAction(title: "继续休息倒计时") { model.resume() }
                    Button("结束本次活动") { model.pause(); confirmLeave = true }
                } else {
                    Text(model.engine.state == .trackingLost ? "等你回到画面里" : "活动暂停").font(.title2)
                    Text(model.engine.state == .trackingLost ? "回到画面，听到倒数后自动继续。" : "先点准备继续，再在镜头前坐好或站好。").font(.callout).foregroundStyle(Color.muted)
                    if model.engine.mode == .camera {
                        if model.engine.state == .trackingLost {
                            Text(model.ready.seconds.map { "\($0)" } ?? model.cameraFraming).font(.system(size:36,weight:.medium,design:.rounded))
                            Button("保持暂停") { model.pause() }
                        } else { PhoneAction(title:"准备继续") { model.armCamera() } }
                    } else { PhoneAction(title:"继续\(model.engine.activity.title)") { model.resume() } }
                    if model.engine.mode == .camera { Button("检查相机 / 重新校准") { model.pause(); model.page = .camera } }
                    Button("结束本次活动") { model.pause(); confirmLeave = true }
                }
            }.padding(26).background(Color.paper,in:RoundedRectangle(cornerRadius:24)).padding(22)
        }
    }
}
struct PhoneHistory: View {
    @ObservedObject var model: PhoneGameModel
    var body: some View {
        NavigationStack {
            ScrollView {
                if model.archive.runs.isEmpty {
                    Text("还没有活动记录，选一座城市开始运动吧。").foregroundStyle(Color.muted).padding(24)
                }
                ForEach(model.archive.runs.prefix(10)) { run in
                    VStack(alignment: .leading, spacing: 6) {
                        HStack {
                            Text((run.activity ?? .journey) != .journey ? run.activity!.title : (City.all.first(where:{$0.id==run.cityID})?.name ?? "城市旅程"))
                            Spacer()
                            Text("\(run.score)分")
                        }
                        HStack {
                            Text(run.mode == .camera ? (run.trackingProfile ?? .fullBody).recordTitle : "触屏试玩")
                            Spacer()
                            if run.activity == .flyingBird {
                                Text("\(run.birdLevel?.city ?? "飞鸟") · \(run.birdDifficulty?.title ?? "旧版") · \(run.flightStars ?? 0)★ · \(run.flightFoodCount ?? 0) 件").foregroundStyle(Color.lilac)
                            } else if run.activity == .pickleball {
                                if let returns = run.returns { Text("\(returns) 次回击").foregroundStyle(Color.lilac) }
                            } else {
                                if let coins = run.coins { Text("\(coins) 小物").foregroundStyle(Color.lilac) }
                                if let counts = run.trainingCounts { Text("\(counts.values.reduce(0,+)) 次动作 · \(Int((run.trainingSeconds ?? 0).rounded())) 秒舒展") }
                            }
                        }
                    }.font(.caption).padding(.horizontal,20).padding(.vertical,8)
                }
            }.background(Color.paper).navigationTitle("活动记录")
        }
    }
}
struct PhoneRelay: View {
    @ObservedObject var model: PhoneGameModel
    @ObservedObject var camera: PhoneCamera
    @ObservedObject var link: CameraLink
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment:.leading,spacing:18) {
                    PhoneCastControls()
                    Text("手机镜头给 Mac 使用").font(.title2)
                    Text(camera.sharingLensGuidance).font(.callout).foregroundStyle(Color.muted)
                    PhonePreview(camera:camera).frame(height:280)
                    PhoneLensControls(camera:camera)
                    Text(link.status).font(.callout)
                    Button("打开权限设置") { camera.openSettings() }
                    Text("发现失败或误点了不允许？到设置中为跃境开启「本地网络」，回来后重新等待连接。").font(.caption).foregroundStyle(Color.muted)
                    if link.active {
                        if link.connectedName == nil && !link.connecting {
                            PhoneAction(title:"重新等待 Mac 连接") { camera.beginSharing() }
                        }
                        Button("停止共享") { camera.stopSharing() }
                    }
                    else { PhoneAction(title:"等待 Mac 连接") { model.pause(); camera.beginSharing() } }
                    Text("在 Mac 的「相机」页面点击「查找手机 App」，选择这台手机，再回到这里允许连接。共享期间保持 App 在前台、手机不锁屏；画面与姿态只在这两台设备间加密传输。退出此页会停止共享。").font(.caption).foregroundStyle(Color.muted)
                }.padding(20)
            }.background(Color.paper).navigationTitle("投屏与大屏").navigationBarTitleDisplayMode(.inline)
                .alert("允许 Mac 使用手机相机？",isPresented:Binding(get:{link.invitationName != nil},set:{_ in})) {
                    Button("允许连接") { link.answerInvitation(true) };Button("拒绝",role:.cancel) { link.answerInvitation(false) }
                } message: { Text("\(link.invitationName ?? "Mac") 请求实时画面与动作数据。仅在你保持共享时传输。") }
        }
    }
}
