import Foundation
import Combine
@preconcurrency import MultipeerConnectivity
import QuestCore

public struct CameraWireFrame: Codable {
    public var version = 1
    public var sequence: UInt64
    public var pose: PoseFrame
    public var jpeg: Data
    public var lens: String
    public var blurred: Bool
    /// Optional for compatibility with version-1 senders predating capture resets.
    public var cast: CastInfo?
    public var captureGeneration: UInt64?
    public init(sequence: UInt64, pose: PoseFrame, jpeg: Data, lens: String, blurred: Bool, captureGeneration: UInt64? = nil, cast: CastInfo? = nil) {
        self.sequence = sequence; self.pose = pose; self.jpeg = jpeg; self.lens = lens; self.blurred = blurred
        self.captureGeneration = captureGeneration; self.cast = cast
    }
    public var isValid: Bool {
        (cast?.isValid ?? true) && version == 1 && !jpeg.isEmpty && jpeg.count <= 700_000 && !lens.isEmpty && lens.utf8.count <= 120 && pose.points.count <= Joint.allCases.count &&
        pose.personCount >= 0 && pose.personCount <= 20 && pose.timestamp.isFinite &&
        (pose.heads?.count ?? 0) <= 10 && (pose.heads?.allSatisfy(\.isValid) ?? true) &&
        pose.points.values.allSatisfy { $0.x.isFinite && $0.y.isFinite && $0.confidence.isFinite && (0...1).contains($0.x) && (0...1).contains($0.y) && (0...1).contains($0.confidence) }
    }
}

/// Local, encrypted peer connection. Phone explicitly approves each incoming invitation.
@MainActor
public final class CameraLink: NSObject, ObservableObject {
    public enum Purpose { case camera, game }
    private let purpose: Purpose
    private var serviceType: String { purpose == .game ? "movequest-cast" : "movequest-cam" }
    private var invitationContext: Data { Data((purpose == .game ? "MoveQuest Cast v1" : "MoveQuest Camera v1").utf8) }
    public struct Peer: Identifiable { public let id: MCPeerID; public var name: String { id.displayName } }
    @Published public private(set) var peers: [Peer] = []
    @Published public private(set) var connectedName: String?
    @Published public private(set) var invitationName: String?
    @Published public private(set) var status = "尚未连接"
    @Published public private(set) var active = false
    @Published public private(set) var connecting = false
    public var onFrame: ((CameraWireFrame) -> Void)?
    public var onDisconnect: (() -> Void)?
    private let peerID: MCPeerID
    private var session: MCSession!
    private var browser: MCNearbyServiceBrowser?
    private var advertiser: MCNearbyServiceAdvertiser?
    private var invitation: ((Bool, MCSession?) -> Void)?
    private var approved: MCPeerID?
    private var lastSequence: UInt64?
    private var epoch = 0
    private let decodeQueue = DispatchQueue(label: "local.movequest.decode", qos: .userInitiated)
    public init(name: String, purpose: Purpose = .camera) {
        self.purpose = purpose
        peerID = MCPeerID(displayName: name); super.init()
        makeSession()
    }
    private func makeSession() {
        session = MCSession(peer: peerID, securityIdentity: nil, encryptionPreference: .required)
        session.delegate = self
    }
    private func resetConnection() {
        // A fresh identity rejects queued decode/delegate work from the old link.
        epoch += 1
        invitation?(false, nil); invitation = nil; invitationName = nil
        session.delegate = nil; session.disconnect()
        approved = nil; connectedName = nil; connecting = false; lastSequence = nil
        makeSession()
    }
    private func discoveryFailed(_ message: String) {
        stop()
        status = message
        onDisconnect?()
    }
    private func expirePendingConnection(after seconds: Double = 21) {
        let currentEpoch = epoch
        Task { [weak self] in
            try? await Task.sleep(for: .seconds(seconds))
            guard let self, self.epoch == currentEpoch, self.active, self.connectedName == nil, self.approved != nil else { return }
            self.resetConnection()
            self.status = "连接未获确认或已超时，请重新选择设备"
            self.onDisconnect?()
        }
    }
    public func startReceiving() {
        stop(); active = true; status = purpose == .game ? "正在查找开启大屏投屏的 iPhone…" : "正在查找打开相机共享的 iPhone…"
        let b = MCNearbyServiceBrowser(peer: peerID, serviceType: serviceType)
        browser = b; b.delegate = self; b.startBrowsingForPeers()
        print("[CameraLink] browser started")
        let currentEpoch = epoch
        Task { [weak self] in
            try? await Task.sleep(for: .seconds(12))
            guard let self, self.epoch == currentEpoch, self.active, self.peers.isEmpty, self.connectedName == nil else { return }
            self.status = self.purpose == .game ? "请在 iPhone 跃境 → 投屏开启 Mac 投屏，两端连接同一 Wi-Fi，并允许本地网络。" : "尚未发现手机。请在 iPhone 跃境 → 投屏 → 手机镜头给 Mac 使用，开启共享并保持前台。"
        }
    }
    public func startSending() {
        stop(); active = true; status = "等待 Mac 连接；收到请求后在此确认"
        let a = MCNearbyServiceAdvertiser(peer: peerID, discoveryInfo: ["version":"1"], serviceType: serviceType)
        advertiser = a; a.delegate = self; a.startAdvertisingPeer()
        print("[CameraLink] advertiser started")
    }
    public func connect(_ peer: Peer) {
        guard active, browser != nil, approved == nil, connectedName == nil else { return }
        epoch += 1; approved = peer.id; connecting = true; lastSequence = nil; expirePendingConnection(); status = "请在 iPhone 上确认连接"
        browser?.invitePeer(peer.id, to: session, withContext: invitationContext, timeout: 20)
    }
    public func answerInvitation(_ accept: Bool) {
        guard let handler = invitation else { return }
        invitation = nil; invitationName = nil
        handler(accept, accept ? session : nil)
        if !accept { approved = nil; connecting = false; status = "已拒绝连接，等待新请求" }
    }
    public func stop() {
        epoch += 1; active = false; connecting = false; invitation?(false,nil); invitation = nil; invitationName = nil
        advertiser?.stopAdvertisingPeer(); browser?.stopBrowsingForPeers(); advertiser = nil; browser = nil
        session?.delegate = nil; session?.disconnect(); makeSession(); peers = []; approved = nil; connectedName = nil; lastSequence = nil; status = "已断开"
    }
    public func send(_ frame: CameraWireFrame) {
        guard active, advertiser != nil, connectedName != nil, !session.connectedPeers.isEmpty, frame.isValid, (purpose == .game) == (frame.cast != nil),
              let bytes = try? JSONEncoder().encode(frame), bytes.count < 1_000_000 else { return }
        do { try session.send(bytes, toPeers: session.connectedPeers, with: .unreliable) }
        catch { status = "发送画面中断：\(error.localizedDescription)" }
    }
}

extension CameraLink: MCSessionDelegate {
    nonisolated public func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        Task { @MainActor [weak self] in
            guard let self, self.active, self.session === session, self.approved == peerID else { return }
            switch state {
            case .connected:
                self.connecting = false; self.connectedName = peerID.displayName; self.status = "已加密连接 · 仅局域网"; self.lastSequence = nil
                print("[CameraLink] encrypted connection established")
            case .connecting: self.status = "正在建立加密连接…"
            case .notConnected:
                self.resetConnection()
                self.status = self.active ? "连接已断开，可重新选择设备" : "已断开"; self.onDisconnect?()
            @unknown default: break
            }
        }
    }
    nonisolated public func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) {
        guard data.count < 1_000_000 else { return }
        decodeQueue.async { [weak self] in
            guard let packet = try? JSONDecoder().decode(CameraWireFrame.self, from: data), packet.isValid else { return }
            Task { @MainActor in
                guard let self, self.active, self.session === session, self.browser != nil, self.approved == peerID,
                      self.connectedName != nil, (self.purpose == .game) == (packet.cast != nil), self.lastSequence.map({ packet.sequence > $0 }) ?? true else { return }
                self.lastSequence = packet.sequence; self.onFrame?(packet)
            }
        }
    }
    nonisolated public func session(_ session: MCSession, didReceive stream: InputStream, withName: String, fromPeer: MCPeerID) {}
    nonisolated public func session(_ session: MCSession, didStartReceivingResourceWithName: String, fromPeer: MCPeerID, with progress: Progress) {}
    nonisolated public func session(_ session: MCSession, didFinishReceivingResourceWithName: String, fromPeer: MCPeerID, at localURL: URL?, withError: Error?) {}
    nonisolated public func session(_ session: MCSession, didReceiveCertificate certificate: [Any]?, fromPeer peerID: MCPeerID, certificateHandler: @escaping (Bool) -> Void) {
        Task { @MainActor [weak self] in certificateHandler(self?.active == true && self?.session === session && self?.approved == peerID) }
    }
}
extension CameraLink: MCNearbyServiceBrowserDelegate {
    nonisolated public func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID, withDiscoveryInfo info: [String : String]?) {
        Task { @MainActor [weak self] in
            guard let self, self.browser === browser, info?["version"] == "1" else { return }
            if !self.peers.contains(where: { $0.id == peerID }) {
                self.peers.append(Peer(id: peerID))
                if self.approved == nil { self.status = "发现 iPhone，选择设备后在手机上允许连接" }
                print("[CameraLink] compatible phone discovered")
            }
        }
    }
    nonisolated public func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {
        Task { @MainActor [weak self] in guard self?.browser === browser else { return }; self?.peers.removeAll { $0.id == peerID } }
    }
    nonisolated public func browser(_ browser: MCNearbyServiceBrowser, didNotStartBrowsingForPeers error: Error) {
        Task { @MainActor [weak self] in
            guard let self, self.browser === browser else { return }
            self.discoveryFailed("无法查找设备，请允许本地网络：\(error.localizedDescription)")
        }
    }
}
extension CameraLink: MCNearbyServiceAdvertiserDelegate {
    nonisolated public func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer peerID: MCPeerID, withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        Task { @MainActor [weak self] in
            guard let self, self.advertiser === advertiser, self.active, self.approved == nil,
                  context == self.invitationContext else { invitationHandler(false,nil); return }
            self.epoch += 1; self.expirePendingConnection()
            self.approved = peerID; self.connecting = true; self.invitation = invitationHandler; self.invitationName = peerID.displayName
        }
    }
    nonisolated public func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didNotStartAdvertisingPeer error: Error) {
        Task { @MainActor [weak self] in
            guard let self, self.advertiser === advertiser else { return }
            self.discoveryFailed("无法建立共享，请允许本地网络：\(error.localizedDescription)")
        }
    }
}
