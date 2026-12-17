import UIKit
import AVFoundation
import Combine
import QuestCore
import QuestCapture
import QuestLink

struct PhoneLens: Identifiable, Equatable {
    let id: String
    let title: String
    let guidance: String
}
@MainActor
final class PhoneCamera: ObservableObject {
    @Published var lenses: [PhoneLens] = []
    @Published var selectedID = ""
    @Published var running = false
    @Published var connecting = false
    @Published var status = "点击启用相机，准备上半身校准"
    @Published var preview: CGImage?
    @Published var pose: PoseFrame?
    @Published var backgroundBlur = true
    @Published var denied = false
    let link = CameraLink(name: "跃境 iPhone")
    var onPose: ((PoseFrame) -> Void)?
    var onReset: (() -> Void)?
    private let driver = PhoneCaptureDriver()
    private var token = 0
    private var sequence: UInt64 = 0
    private var ultraWideID: String?
    private var sharingSession = false
    private var standaloneLensID: String?
    private var resumeAfterBackground = false
    var lensTitle: String { lenses.first(where: { $0.id == selectedID })?.title ?? "相机" }
    var lensGuidance: String { lenses.first(where: { $0.id == selectedID })?.guidance ?? "请选择可用镜头" }
    var hasUltraWide: Bool { ultraWideID != nil }
    var sharingLensGuidance: String {
        hasUltraWide ? "每次开始共享默认使用后置0.5x超广角；共享期间可手动切换镜头" : "此设备未发现后置超广角；共享使用当前镜头"
    }
    init() {
        let discovery = AVCaptureDevice.DiscoverySession(deviceTypes: [.builtInUltraWideCamera,.builtInWideAngleCamera], mediaType: .video, position: .unspecified)
        ultraWideID = discovery.devices.first { $0.position == .back && $0.deviceType == .builtInUltraWideCamera }?.uniqueID
        lenses = discovery.devices.map {
            let front = $0.position == .front
            let ultra = $0.deviceType == .builtInUltraWideCamera
            return PhoneLens(id: $0.uniqueID,
                             title: front ? "前置" : (ultra ? "后置 0.5×" : "后置 1×"),
                             guidance: front ? "前置最大视野" : (ultra ? "后置0.5x超广角" : "后置主摄最大视野"))
        }
            .sorted { $0.title < $1.title }
        selectedID = lenses.first(where: { $0.title == "前置" })?.id ?? lenses.first?.id ?? ""
        driver.onFrame = { [weak self] result, generation in
            DispatchQueue.main.async {
                guard let self, self.token == generation, self.connecting || self.running else { return }
                self.preview = result.image; self.pose = result.pose; self.running = true; self.connecting = false
                self.status = "\(self.lensTitle) · \(result.image?.width ?? 0)×\(result.image?.height ?? 0) · 实时画面"
                self.onPose?(result.pose)
                if let jpeg = result.jpeg, self.link.connectedName != nil {
                    self.sequence &+= 1
                    self.link.send(CameraWireFrame(sequence: self.sequence, pose: result.pose, jpeg: jpeg, lens: self.lensTitle, blurred: self.backgroundBlur, captureGeneration: UInt64(generation)))
                }
            }
        }
        driver.onFailure = { [weak self] message, generation in
            DispatchQueue.main.async {
                guard let self, self.token == generation else { return }
                let shouldResume = UIApplication.shared.applicationState != .active && (self.running || self.connecting)
                // A capture interruption must not silently remove the phone from
                // Mac discovery. Keep the explicitly enabled sharing session alive
                // so the user can restart the lens from the same page.
                if self.sharingSession && self.link.active { self.stopCapture(); UIApplication.shared.isIdleTimerDisabled = true }
                else { self.stop() }
                self.resumeAfterBackground = shouldResume
                self.status = message
            }
        }
        link.onDisconnect = { [weak self] in
            guard let self, !self.link.active else { return }
            // Discovery failure also exits sharing; preserve the link's error text.
            self.finishSharing()
        }
    }
    func select(_ id: String) {
        guard id != selectedID, lenses.contains(where: { $0.id == id }) else { return }
        let shouldRestart = running || connecting
        stopCapture(); selectedID = id
        if shouldRestart { connect() }
    }
    func setBlur(_ value: Bool) { backgroundBlur = value; driver.setBlur(value) }
    func connect() {
        guard !connecting, !running else { return }
        token += 1; let generation = token; connecting = true; denied = false
        status = "正在启用\(lensTitle)…"
        print("[Camera] request generation=\(generation) lens=\(lensTitle) applicationState=\(UIApplication.shared.applicationState.rawValue)")
        Task {
            let allowed: Bool
            switch AVCaptureDevice.authorizationStatus(for: .video) {
            case .authorized: allowed = true
            case .notDetermined: allowed = await AVCaptureDevice.requestAccess(for: .video)
            default: allowed = false
            }
            guard generation == token else { return }
            guard allowed else { connecting = false; denied = true; status = "请在系统设置允许跃境使用相机"; return }
            guard !selectedID.isEmpty else { connecting = false; status = "此设备没有可用相机，可先触屏试玩"; return }
            UIApplication.shared.isIdleTimerDisabled = true
            onReset?(); driver.setBlur(backgroundBlur); driver.start(selectedID, generation: generation)
            try? await Task.sleep(for: .seconds(15))
            guard generation == token, connecting else { return }
            stopCapture(); status = "相机未返回画面，请重试"
        }
    }
    func beginSharing() {
        // Apply the relay default once per new sharing session. Repeated starts
        // and reconnects within that session preserve the user's later choice.
        if !sharingSession {
            standaloneLensID = selectedID
            sharingSession = true
            if let ultraWideID { select(ultraWideID) }
        }
        connect(); link.startSending(); driver.setSharing(true)
        UIApplication.shared.isIdleTimerDisabled = true
    }
    func stopSharing() { link.stop(); finishSharing() }
    private func finishSharing() {
        let restoreID = standaloneLensID
        standaloneLensID = nil; sharingSession = false
        driver.setSharing(false)
        if let restoreID, restoreID != selectedID, lenses.contains(where: { $0.id == restoreID }) {
            if running || connecting {
                select(restoreID)
            } else {
                // Remember the standalone choice without starting a stopped camera.
                selectedID = restoreID
            }
        }
        UIApplication.shared.isIdleTimerDisabled = running || connecting
    }
    func stopCapture() {
        resumeAfterBackground = false
        token += 1; driver.stop(); preview = nil; pose = nil; running = false; connecting = false; UIApplication.shared.isIdleTimerDisabled = false; onReset?()
    }
    func suspendForBackground() {
        // A system interruption may arrive before the scene enters background.
        let requested = running || connecting || resumeAfterBackground
        stop()
        resumeAfterBackground = requested
    }
    func resumeFromBackground() {
        guard resumeAfterBackground else { return }
        resumeAfterBackground = false
        connect()
    }
    func stop() {
        // Stop first so restoring the standalone lens cannot restart capture.
        stopCapture(); stopSharing(); status = "相机已关闭"
    }
    func openSettings() { if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) } }
}

private final class PhoneCaptureDriver: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    private var session = AVCaptureSession()
    private var activeOutput: AVCaptureVideoDataOutput?
    private let queue = DispatchQueue(label: "local.movequest.phone.capture", qos: .userInitiated)
    private let processor = PoseImageProcessor()
    private var generation = 0
    private var blur = true
    private var sharing = false
    private var lastFrame = 0.0
    private var active = false
    private var diagnosticFrames = 0
    private var observers: [NSObjectProtocol] = []
    var onFrame: ((ProcessedFrame, Int) -> Void)?
    var onFailure: ((String, Int) -> Void)?
    private func observeSession(_ session: AVCaptureSession, generation: Int) {
        for name in [AVCaptureSession.wasInterruptedNotification, AVCaptureSession.runtimeErrorNotification] {
            observers.append(NotificationCenter.default.addObserver(forName: name, object: session, queue: nil) { [weak self, weak session] _ in
                guard let self, let session else { return }
                self.queue.async {
                    guard self.session === session, self.activeOutput != nil else { return }
                    self.active = false; self.activeOutput = nil
                    self.onFailure?("相机中断，请回到 App 重新连接", generation)
                }
            })
        }
    }
    // Called only on the capture queue. Retire both notification and frame sources.
    private func stopSession() {
        active = false; activeOutput = nil
        observers.forEach { NotificationCenter.default.removeObserver($0) }; observers.removeAll()
        session.outputs.compactMap { $0 as? AVCaptureVideoDataOutput }.forEach { $0.setSampleBufferDelegate(nil, queue: nil) }
        session.stopRunning()
        session.beginConfiguration()
        session.inputs.forEach { session.removeInput($0) }
        session.outputs.forEach { session.removeOutput($0) }
        session.commitConfiguration()
    }
    func setBlur(_ value: Bool) { queue.async { self.blur = value } }
    func setSharing(_ value: Bool) { queue.async { self.sharing = value } }
    func stop() { queue.async { self.stopSession() } }
    func start(_ deviceID: String, generation: Int) {
        queue.async {
            self.stopSession()
            self.session = AVCaptureSession()
            self.observeSession(self.session, generation: generation)
            self.diagnosticFrames = 0; self.generation = generation; self.lastFrame = 0; self.active = false
            self.session.beginConfiguration()
            guard let device = AVCaptureDevice(uniqueID: deviceID) else {
                self.session.commitConfiguration(); self.onFailure?("找不到所选镜头", generation); return
            }
            do {
                let input = try AVCaptureDeviceInput(device: device)
                guard self.session.canAddInput(input) else { throw CaptureError.unavailable }
                self.session.addInput(input)
                // Establish the session first; activeFormat below takes ownership
                // of resolution (inputPriority). Never set a preset after it.
                if self.session.canSetSessionPreset(.high) { self.session.sessionPreset = .high }
                let output = AVCaptureVideoDataOutput()
                output.automaticallyConfiguresOutputBufferDimensions = false
                output.deliversPreviewSizedOutputBuffers = false
                output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
                output.alwaysDiscardsLateVideoFrames = true; output.setSampleBufferDelegate(self, queue: self.queue)
                guard self.session.canAddOutput(output) else { throw CaptureError.unavailable }
                self.session.addOutput(output)
                self.activeOutput = output
                guard let format = Self.widestFormat(for: device),
                      let duration = Self.frameDuration(for: format) else { throw CaptureError.unavailable }
                try device.lockForConfiguration()
                do {
                    defer { device.unlockForConfiguration() }
                    device.activeFormat = format
                    device.activeVideoMinFrameDuration = duration
                    device.activeVideoMaxFrameDuration = duration
                    device.videoZoomFactor = device.minAvailableVideoZoomFactor
                }
                if let connection = output.connection(with: .video) {
                    if connection.isVideoRotationAngleSupported(90) { connection.videoRotationAngle = 90 }
                    if connection.isVideoMirroringSupported { connection.automaticallyAdjustsVideoMirroring = false; connection.isVideoMirrored = false }
                    if connection.isVideoStabilizationSupported { connection.preferredVideoStabilizationMode = .off }
                }
                self.session.commitConfiguration()
                self.session.startRunning(); self.active = self.session.isRunning
                let actual = device.activeFormat
                let dimensions = CMVideoFormatDescriptionGetDimensions(actual.formatDescription)
                let stabilization = output.connection(with: .video)?.activeVideoStabilizationMode.rawValue ?? -1
                print("[Camera] started \(device.localizedName) type=\(device.deviceType.rawValue) position=\(device.position.rawValue) format=\(dimensions.width)x\(dimensions.height) subtype=\(CMFormatDescriptionGetMediaSubType(actual.formatDescription)) horizontalFOV=\(actual.videoFieldOfView) correctedHorizontalFOV=\(actual.geometricDistortionCorrectedVideoFieldOfView) distortionCorrection=\(device.isGeometricDistortionCorrectionEnabled) zoom=\(device.videoZoomFactor) minZoom=\(device.minAvailableVideoZoomFactor) fps=\(1 / CMTimeGetSeconds(device.activeVideoMinFrameDuration)) stabilization=\(stabilization) preset=\(self.session.sessionPreset.rawValue)")
                if !self.active { self.onFailure?("无法启用相机", generation) }
            } catch {
                self.session.commitConfiguration(); self.onFailure?("相机启动失败：\(error.localizedDescription)", generation)
            }
        }
    }
    private static func supports30FPS(_ format: AVCaptureDevice.Format) -> Bool {
        format.videoSupportedFrameRateRanges.contains { $0.minFrameRate <= 30 && $0.maxFrameRate >= 30 }
    }

    private static func frameDuration(for format: AVCaptureDevice.Format) -> CMTime? {
        if supports30FPS(format) { return CMTime(value: 1, timescale: 30) }
        // Unusual hardware fallback: use an advertised endpoint, never force an
        // unsupported 30 fps duration or upscale a small buffer.
        let durations = format.videoSupportedFrameRateRanges
            .filter({ $0.maxFrameRate > 0 })
            .map { $0.minFrameRate > 30 ? $0.maxFrameDuration : $0.minFrameDuration }
        return durations.min {
            abs(1 / CMTimeGetSeconds($0) - 30) < abs(1 / CMTimeGetSeconds($1) - 30)
        }
    }

    private static func widestFormat(for device: AVCaptureDevice) -> AVCaptureDevice.Format? {
        let capped = device.formats.filter {
            let d = CMVideoFormatDescriptionGetDimensions($0.formatDescription)
            return CMFormatDescriptionGetMediaType($0.formatDescription) == kCMMediaType_Video
                && d.width > 0 && d.height > 0 && max(d.width, d.height) <= 1920
                && frameDuration(for: $0) != nil
        }
        let at30 = capped.filter { supports30FPS($0) }
        let supported = at30.isEmpty ? capped : at30
        let usable = supported.filter {
            let d = CMVideoFormatDescriptionGetDimensions($0.formatDescription)
            return max(d.width, d.height) >= 640 && min(d.width, d.height) >= 480
        }
        // SDK videoFieldOfView is landscape horizontal FOV. At our existing 90°
        // rotation, sensor vertical coverage determines portrait horizontal
        // coverage. Compare its rectilinear estimate; equal horizontal FOV thus
        // favors 4:3 over a vertically cropped 16:9 format.
        func coverage(_ format: AVCaptureDevice.Format) -> Double {
            let d = CMVideoFormatDescriptionGetDimensions(format.formatDescription)
            let corrected = format.geometricDistortionCorrectedVideoFieldOfView
            // Unknown corrected FOV must not discard a valid native FOV.
            // This fallback is an estimate, not measured corrected coverage.
            let horizontal = device.isGeometricDistortionCorrectionEnabled && corrected > 0 && corrected < 180
                ? corrected : format.videoFieldOfView
            guard horizontal > 0, horizontal < 180 else { return 0 }
            return 2 * atan(tan(Double(horizontal) * .pi / 360) * Double(d.height) / Double(d.width))
        }
        return (usable.isEmpty ? supported : usable).max { lhs, rhs in
            let l = coverage(lhs), r = coverage(rhs)
            if l != r { return l < r }
            let ld = CMVideoFormatDescriptionGetDimensions(lhs.formatDescription)
            let rd = CMVideoFormatDescriptionGetDimensions(rhs.formatDescription)
            let lAspect = abs(Double(ld.width) / Double(ld.height) - 4.0 / 3.0)
            let rAspect = abs(Double(rd.width) / Double(rd.height) - 4.0 / 3.0)
            if lAspect != rAspect { return lAspect > rAspect }
            return Int64(ld.width) * Int64(ld.height) < Int64(rd.width) * Int64(rd.height)
        }
    }
    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        let now = ProcessInfo.processInfo.systemUptime
        guard active, output === activeOutput, now - lastFrame >= 1.0 / 20, let buffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        lastFrame = now
        autoreleasepool {
            let result = processor.process(buffer, timestamp: now, blur: blur, encodeJPEG: sharing)
            if diagnosticFrames < 3 {
                CVPixelBufferLockBaseAddress(buffer, .readOnly)
                var sum = 0, count = 0
                if let base = CVPixelBufferGetBaseAddress(buffer) {
                    let stride = CVPixelBufferGetBytesPerRow(buffer), w = CVPixelBufferGetWidth(buffer), h = CVPixelBufferGetHeight(buffer)
                    for y in Swift.stride(from: 0, to: h, by: 40) { for x in Swift.stride(from: 0, to: w, by: 40) {
                        let p = base.advanced(by: y * stride + x * 4).assumingMemoryBound(to: UInt8.self)
                        sum += Int(p[0]) + Int(p[1]) + Int(p[2]); count += 3
                    } }
                }
                CVPixelBufferUnlockBaseAddress(buffer, .readOnly)
                print("[Camera] frame=\(diagnosticFrames) raw=\(CVPixelBufferGetWidth(buffer))x\(CVPixelBufferGetHeight(buffer)) preview=\(result.image?.width ?? 0)x\(result.image?.height ?? 0) brightness=\(sum/max(1,count)) blur=\(blur) processingMS=\(Int((ProcessInfo.processInfo.systemUptime-now)*1000))")
                diagnosticFrames += 1
            }
            onFrame?(result, generation)
        }
    }
    enum CaptureError: Error { case unavailable }
}
