import AppKit
import Combine
import AVFoundation
import Vision
import CoreImage
import QuestCore
import QuestCapture
import QuestLink
import ImageIO

struct CameraChoice: Identifiable, Equatable {
    let id: String
    let name: String
    let isPhone: Bool
    let priority: Int
}

@MainActor
final class CameraController: ObservableObject {
    @Published var devices: [CameraChoice] = []
    @Published var selectedID = ""
    @Published var status = "自动发现本机和 iPhone 摄像头"
    @Published var running = false
    @Published var connecting = false
    @Published var denied = false
    @Published var preview: CGImage?
    @Published var frame: PoseFrame?
    @Published var fps = 0.0
    @Published var centerStageEnabled = AVCaptureDevice.isCenterStageEnabled
    @Published var sourceDimensions = ""
    @Published var blurBackground = true
    @Published var remoteMode = false
    @Published var remoteLens = ""
    let phoneLink = CameraLink(name: "跃境 Mac")
    var selectedIsPhone: Bool { devices.first(where: { $0.id == selectedID })?.isPhone == true }
    var onPose: ((PoseFrame) -> Void)?
    var onDisconnect: (() -> Void)?
    private let driver = CaptureDriver()
    private var discovery = AVCaptureDevice.DiscoverySession(
        deviceTypes: [.builtInWideAngleCamera, .external, .continuityCamera], mediaType: .video, position: .unspecified)
    private var discoveryObservation: NSKeyValueObservation?
    private var generation = 0
    private var observers: [NSObjectProtocol] = []
    private var manuallySelected = false
    private var remoteCaptureGeneration: UInt64?
    private var searchTask: Task<Void, Never>?
    private var linkObservation: AnyCancellable?

    init() {
        phoneLink.onFrame = { [weak self] packet in
            guard let self, self.remoteMode else { return }
            if self.remoteLens != packet.lens || self.remoteCaptureGeneration != packet.captureGeneration {
                self.remoteLens = packet.lens
                self.remoteCaptureGeneration = packet.captureGeneration
                self.onDisconnect?()
            }
            guard let source = CGImageSourceCreateWithData(packet.jpeg as CFData, nil),
                  let picture = CGImageSourceCreateImageAtIndex(source, 0, nil) else { return }
            self.preview = picture; self.sourceDimensions = "\(picture.width) × \(picture.height)"
            self.frame = packet.pose; self.running = true; self.connecting = false
            self.status = "iPhone App · \(packet.lens) · 局域网加密连接"
            self.onPose?(packet.pose)
        }
        phoneLink.onDisconnect = { [weak self] in
            guard let self, self.remoteMode else { return }
            self.running = false; self.connecting = false; self.preview = nil; self.frame = nil
            self.remoteCaptureGeneration = nil; self.status = "iPhone App 已断开"
            self.onDisconnect?()
        }
        linkObservation = phoneLink.$status.sink { [weak self] message in
            guard let self, !self.running, self.remoteMode || self.phoneLink.active else { return }
            self.status = message
        }
        driver.onFrame = { [weak self] frame, image, fps, generation in
            DispatchQueue.main.async {
                guard let self, self.generation == generation, self.connecting || self.running else { return }
                self.frame = frame; self.preview = image; self.fps = fps
                self.running = true; self.connecting = false; self.status = "相机已连接 · 本机处理"
                self.onPose?(frame)
            }
        }
        driver.onDimensions = { [weak self] dimensions, generation in
            DispatchQueue.main.async {
                guard let self, self.generation == generation else { return }
                self.sourceDimensions = dimensions
                self.centerStageEnabled = AVCaptureDevice.isCenterStageEnabled
            }
        }
        driver.onStatus = { [weak self] message, generation, failed in
            DispatchQueue.main.async {
                guard let self, self.generation == generation else { return }
                self.status = message
                if failed {
                    self.disconnect()
                    self.status = message
                }
            }
        }
        for name in [AVCaptureDevice.wasConnectedNotification, AVCaptureDevice.wasDisconnectedNotification] {
            observers.append(NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                Task { @MainActor in self?.refresh(rebuild: false) }
            })
        }
        refresh()
    }

    func refresh(rebuild: Bool = true) {
        if rebuild {
            discoveryObservation?.invalidate()
            discovery = AVCaptureDevice.DiscoverySession(
                deviceTypes: [.builtInWideAngleCamera, .external, .continuityCamera], mediaType: .video, position: .unspecified)
            discoveryObservation = discovery.observe(\.devices, options: [.new]) { [weak self] _, _ in
                DispatchQueue.main.async { self?.refresh(rebuild: false) }
            }
        }
        devices = discovery.devices.map {
            CameraChoice(id: $0.uniqueID, name: $0.localizedName, isPhone: $0.isContinuityCamera,
                         priority: $0.isContinuityCamera ? 2 : ($0.deviceType == .builtInWideAngleCamera ? 0 : 1))
        }.sorted { $0.priority == $1.priority ? $0.name < $1.name : $0.priority < $1.priority }
        if !remoteMode, !selectedID.isEmpty, !devices.contains(where: { $0.id == selectedID }) {
            if running || connecting { disconnect(); status = "相机已断开，请重新连接" }
            manuallySelected = false
        }
        let candidates = devices.map { CameraCandidate(id: $0.id, kind: CameraKind(rawValue: $0.priority) ?? .localUSB) }
        selectedID = CameraPolicy.preferred(candidates, current: selectedID, manual: manuallySelected, active: running || connecting)

    }

    func select(_ id: String) {
        guard selectedID != id || remoteMode else { return }
        if running || connecting || phoneLink.active { disconnect() }
        selectedID = id; manuallySelected = true
    }

    func beginPhoneSearch(alsoWaitForSystemCamera: Bool = false) {
        disconnect()
        phoneLink.startReceiving()
        status = phoneLink.status
        let token = generation
        searchTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(2))
                guard !Task.isCancelled, let self, token == self.generation, self.phoneLink.active else { return }
                self.refresh(rebuild: false)
                // An explicit App-sharing choice is never replaced by a system camera.
                if alsoWaitForSystemCamera, !self.selectedID.isEmpty, !self.remoteMode {
                    self.connect(); return
                }
            }
        }
    }
    func connectPhone(_ peer: CameraLink.Peer) {
        guard !phoneLink.connecting, phoneLink.connectedName == nil else { return }
        searchTask?.cancel(); driver.stop(); generation += 1; running = false; connecting = true
        preview = nil; frame = nil; remoteMode = true; remoteLens = ""; remoteCaptureGeneration = nil; onDisconnect?()
        phoneLink.connect(peer)
        let token = generation
        Task { [weak self] in
            try? await Task.sleep(for: .seconds(25))
            guard let self, self.generation == token, self.remoteMode, self.connecting else { return }
            self.disconnect()
            self.status = "未收到手机画面，请在 iPhone 允许连接并保持共享页面前台，再重新查找。"
        }
    }
    func setBackgroundBlur(_ enabled: Bool) {
        blurBackground = enabled; driver.setBlur(enabled)
    }
    func connect() {
        guard !connecting, !running else { return }
        refresh()
        if selectedID.isEmpty {
            // Starting a game while browsing must not tear down the phone search.
            if phoneLink.active { status = phoneLink.status; return }
            beginPhoneSearch(alsoWaitForSystemCamera: true)
            return
        }
        searchTask?.cancel()
        remoteMode = false; phoneLink.stop()
        generation += 1
        let token = generation
        connecting = true; denied = false; status = "正在连接相机…"
        Task { [self] in
            let authorized: Bool
            switch AVCaptureDevice.authorizationStatus(for: .video) {
            case .authorized: authorized = true
            case .notDetermined: authorized = await AVCaptureDevice.requestAccess(for: .video)
            default: authorized = false
            }
            guard token == generation else { return }
            guard authorized else {
                connecting = false; denied = true
                status = "相机权限未开启，请到系统设置允许“跃境”使用相机"; return
            }
            refresh()
            if selectedID.isEmpty {
                connecting = false; beginPhoneSearch(alsoWaitForSystemCamera: true); return
            }
            guard token == generation else { return }
            guard !selectedID.isEmpty else {
                connecting = false; beginPhoneSearch(alsoWaitForSystemCamera: true); return
            }
            driver.setBlur(blurBackground)
            driver.start(deviceID: selectedID, generation: token)
            Task { [weak self] in
                try? await Task.sleep(for: .seconds(15))
                guard let self, self.generation == token, self.connecting else { return }
                self.disconnect()
                self.status = "未收到相机画面，请检查连接后重试。"
            }
        }
    }

    func disconnect() {
        searchTask?.cancel(); searchTask = nil
        generation += 1; driver.stop(); phoneLink.stop(); remoteMode = false
        remoteCaptureGeneration = nil
        running = false; connecting = false; preview = nil; frame = nil; fps = 0
        status = "相机已关闭"; onDisconnect?()
    }

    func useFixedFraming() {
        AVCaptureDevice.centerStageControlMode = .cooperative
        AVCaptureDevice.isCenterStageEnabled = false
        centerStageEnabled = AVCaptureDevice.isCenterStageEnabled
    }
    func openFramingControls() {
        AVCaptureDevice.showSystemUserInterface(.videoEffects)
    }

    func openNetworkSettings() {
        if let url = URL(string: "x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_LocalNetwork") { NSWorkspace.shared.open(url) }
    }

    func openPrivacySettings() {
        if let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Camera") {
            NSWorkspace.shared.open(url)
        }
    }
}

/// Session configuration and Vision inference share one serial background queue.
/// No audio input, image recording, cloud requests, or camera access at app launch.
private final class CaptureDriver: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    private var session = AVCaptureSession()
    private var activeOutput: AVCaptureVideoDataOutput?
    private let queue = DispatchQueue(label: "com.movequest.capture", qos: .userInitiated)
    private let processor = PoseImageProcessor()
    private var blur = true
    private var generation = 0
    private var lastFrameTime = 0.0
    private var observers: [NSObjectProtocol] = []
    var onFrame: ((PoseFrame, CGImage?, Double, Int) -> Void)?
    var onStatus: ((String, Int, Bool) -> Void)?
    var onDimensions: ((String, Int) -> Void)?
    private var lastDimensions = ""
    private var lastCenterStage = false

    private func observeSession(_ session: AVCaptureSession, generation: Int) {
        for name in [AVCaptureSession.wasInterruptedNotification, AVCaptureSession.runtimeErrorNotification] {
            observers.append(NotificationCenter.default.addObserver(forName: name, object: session, queue: nil) { [weak self, weak session] _ in
                guard let self, let session else { return }
                self.queue.async {
                    guard self.session === session, self.activeOutput != nil else { return }
                    self.activeOutput = nil
                    self.onStatus?("相机暂时不可用，请检查 iPhone 后重新连接", generation, true)
                }
            })
        }
    }

    // Called only on the capture queue. Retire both notification and frame sources.
    private func stopSession() {
        activeOutput = nil
        observers.forEach { NotificationCenter.default.removeObserver($0) }; observers.removeAll()
        session.outputs.compactMap { $0 as? AVCaptureVideoDataOutput }.forEach { $0.setSampleBufferDelegate(nil, queue: nil) }
        session.stopRunning()
        session.beginConfiguration()
        session.inputs.forEach { session.removeInput($0) }
        session.outputs.forEach { session.removeOutput($0) }
        session.commitConfiguration()
    }

    func start(deviceID: String, generation: Int) {
        queue.async { [self] in
            stopSession()
            session = AVCaptureSession()
            observeSession(session, generation: generation)
            self.generation = generation; lastFrameTime = 0; lastDimensions = ""
            session.beginConfiguration()
            guard let device = AVCaptureDevice(uniqueID: deviceID) else {
                session.commitConfiguration(); onStatus?("找不到这台相机，请刷新设备列表", generation, true); return
            }
            do {
                let input = try AVCaptureDeviceInput(device: device)
                guard session.canAddInput(input) else {
                    session.commitConfiguration(); onStatus?("无法打开相机，可能被其他应用占用", generation, true); return
                }
                session.addInput(input)
                if session.canSetSessionPreset(.hd1280x720) { session.sessionPreset = .hd1280x720 }
                let output = AVCaptureVideoDataOutput()
                output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
                output.alwaysDiscardsLateVideoFrames = true
                output.setSampleBufferDelegate(self, queue: queue)
                guard session.canAddOutput(output) else {
                    session.commitConfiguration(); onStatus?("相机不支持视频输出", generation, true); return
                }
                session.addOutput(output)
                activeOutput = output
                if let connection = output.connection(with: .video), connection.isVideoMirroringSupported {
                    connection.automaticallyAdjustsVideoMirroring = false; connection.isVideoMirrored = false
                }
                session.commitConfiguration()
                session.startRunning()
                if !session.isRunning { onStatus?("相机启动失败，请检查 iPhone 的连接", generation, true) }
                else { onStatus?("等待相机画面…", generation, false) }
            } catch {
                session.commitConfiguration()
                onStatus?("相机连接失败：\(error.localizedDescription)", generation, true)
            }
        }
    }
    func stop() { queue.async { [self] in stopSession() } }
    func setBlur(_ enabled: Bool) { queue.async { [self] in blur = enabled } }

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        let time = ProcessInfo.processInfo.systemUptime
        guard output === activeOutput, time - lastFrameTime >= 1.0 / 15,
              let buffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let fps = lastFrameTime > 0 ? 1 / (time - lastFrameTime) : 0
        lastFrameTime = time
        let dimensions = "\(CVPixelBufferGetWidth(buffer)) × \(CVPixelBufferGetHeight(buffer))"
        let centerStage = AVCaptureDevice.isCenterStageEnabled
        if dimensions != lastDimensions || centerStage != lastCenterStage {
            lastDimensions = dimensions; lastCenterStage = centerStage
            onDimensions?(dimensions, generation)
        }
        autoreleasepool {
            let processed = processor.process(buffer, timestamp: time, blur: blur)
            onFrame?(processed.pose, processed.image, fps, generation)
        }
    }
}
