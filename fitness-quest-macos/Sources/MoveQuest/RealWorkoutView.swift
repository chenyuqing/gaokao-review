import SwiftUI
import AVFoundation
import QuestCore

/// Shared city setup, not a separate workout mode or catalogue.
struct CityWorkoutOptions: View {
    let cityID: String
    @Binding var intervals: Int
    @Binding var music: Bool
    private static let hasJogAudio = Art.url("shanghai-jog", extension: "m4a") != nil
    @Binding var metronome: Bool
    @Binding var jumps: Bool
    @Binding var recognition: RecognitionDifficulty
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if cityID == "shanghai" {
                HStack {
                    Label("上海 · 超慢跑", systemImage: "figure.run").font(.headline)
                    Spacer()
                    TextField("段数", value: $intervals, format: .number)
                        .textFieldStyle(.roundedBorder).frame(width: 60)
                        .accessibilityLabel("五分钟间隔个数")
                    Stepper("段 × 5分钟", value: $intervals, in: 1...24).fixedSize()
                }
                Text("运动 \(max(1, min(24, intervals))*5) 分钟 · 每段5分钟，段间休息30秒，最后一段直接完成。默认2段，可输入1–24段。")
                    .font(.caption).foregroundStyle(Color.muted)
                HStack {
                    Toggle("节拍器 · 180拍/分", isOn: $metronome)
                    if Self.hasJogAudio {
                        Toggle("原视频音频", isOn: $music)
                    }
                }.toggleStyle(.switch).font(.caption)
                if Self.hasJogAudio {
                    Text("原视频音频和节拍器可以分别关闭。")
                        .font(.caption2).foregroundStyle(Color.muted)
                }
            } else {
                Label(CityTrainingPlan(cityID: cityID).title, systemImage: "figure.strengthtraining.functional").font(.headline)
                Text(CityTrainingPlan(cityID: cityID).sections.enumerated().map { "\($0.offset+1). \($0.element)" }.joined(separator: "  →  "))
                    .font(.caption).foregroundStyle(Color.muted).fixedSize(horizontal: false, vertical: true)
                if cityID == "newyork" {
                    Toggle("加入开合跳与深蹲跳（可选跳跃进阶）", isOn: $jumps).font(.caption)
                    Text("默认用后踢腿与侧抬膝替代跳跃；有不适请停止。腿部动作需拍到双腿。")
                        .font(.caption2).foregroundStyle(Color.muted)
                } else if cityID == "giza" || cityID == "london" {
                    Text(cityID == "giza" ? "准备一条弹力带，检查是否破损；选择轻阻力、踩稳后再开始。建议镜头同时拍到肩、髋与器材。" : "准备轻哑铃；前平举、侧平举不超过舒适肩高，硬拉请让髋与膝入镜。")
                        .font(.caption2).foregroundStyle(Color.muted)
                }
                HStack {
                    Label("动作识别", systemImage: "figure.mind.and.body").font(.subheadline)
                    Spacer()
                    Picker("动作识别", selection: $recognition) {
                        Text("易").tag(RecognitionDifficulty.easy)
                        Text("难").tag(RecognitionDifficulty.hard)
                    }.pickerStyle(.segmented).labelsHidden().frame(width: 144)
                }
                Text(recognition == .easy ? "小幅活动就计次，拉伸保持时计时" : "动作回位后计次，拉伸保持时计时")
                    .font(.caption).foregroundStyle(Color.muted)
            }
        }.padding(12).background(Color.lilac.opacity(0.055), in: RoundedRectangle(cornerRadius: Radius.card))
    }
}

/// Audio follows the game state. No audio while paused, resting, warming up,
/// tracking-lost, in background, or finished; source position tracks active time.
@MainActor
final class JogAudio {
    private var music: AVAudioPlayer?
    private var click: AVAudioPlayer?
    private var initialized = false
    private func prepare() {
        guard !initialized else { return }; initialized = true
        if let url = Art.url("shanghai-jog", extension: "m4a") { music = try? AVAudioPlayer(contentsOf: url); music?.numberOfLoops = -1; music?.volume = 0.42 }
        if let url = Art.url("jog-metronome-180", extension: "wav") { click = try? AVAudioPlayer(contentsOf: url); click?.numberOfLoops = -1; click?.volume = 0.6 }
    }
    func update(_ engine: GameEngine, music enabled: Bool, metronome: Bool, audible: Bool) {
        guard engine.isSlowJog, engine.state == .playing, !engine.warmingUp, audible,
              engine.mode == .keyboard || engine.control.poseKnown else { stop(); return }
        prepare()
        if enabled, let music, !music.isPlaying {
            music.currentTime = engine.jogTotalSeconds.truncatingRemainder(dividingBy: max(1, music.duration)); music.play()
        } else if !enabled { music?.pause() }
        if metronome, let click {
            let offset = JogRhythm(elapsed: engine.jogTotalSeconds).audioOffset(duration: click.duration)
            if !click.isPlaying {
                click.currentTime = offset; click.play()
            } else {
                let delta = abs(click.currentTime - offset)
                let distance = min(delta, max(0, click.duration - delta))
                if distance > 0.055 { click.currentTime = offset }
            }
        } else { click?.pause() }
    }
    func stop() { music?.pause(); click?.pause() }
}
