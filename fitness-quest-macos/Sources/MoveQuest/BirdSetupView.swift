import SwiftUI
import QuestCore

/// One configuration screen shared by the Mac and phone app.
struct BirdSetupView: View {
    @Binding var level: BirdLevel
    @Binding var difficulty: BirdDifficulty
    @Binding var avatar: BirdAvatar
    @Binding var collection: BirdCollection
    let archive: QuestArchive
    var launch: (InputMode) -> Void
    @Environment(\.dismiss) private var dismiss
    private func art(_ name: String) -> Image {
        #if os(macOS)
        Image(nsImage: Art.image(name))
        #else
        Image(uiImage: Art.image(name))
        #endif
    }
    var body: some View {
        VStack(spacing: 0) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(tightPunct("飞过一座城，收集小惊喜。", size: 24)).font(.system(size: 24, weight: .medium, design: .serif))
                    Text("FLYING BIRD / 01—05").font(.caption).tracking(2)
                }
                Spacer()
                Button { dismiss() } label: { Image(systemName: "xmark").font(.system(size: 13, weight: .semibold)).frame(width: 32, height: 32).background(Color.ink.opacity(0.06), in: Circle()) }.buttonStyle(.plain).accessibilityLabel("关闭飞鸟设置")
            }.padding(22)
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    Text("01  选择旅伴").font(.headline)
                    HStack(spacing: 12) {
                        ForEach(BirdAvatar.allCases, id: \.self) { bird in
                            Button { avatar = bird } label: {
                                VStack(spacing: 7) {
                                    art(bird.asset).resizable().scaledToFit().frame(height: 70)
                                    Text(bird.title).font(.caption.weight(.medium))
                                }.frame(maxWidth: .infinity).padding(10)
                                    .background(avatar == bird ? Color.lilac.opacity(0.14) : .white.opacity(0.6), in: RoundedRectangle(cornerRadius: Radius.panel))
                                    .overlay(RoundedRectangle(cornerRadius: Radius.panel).stroke(avatar == bird ? Color.lilac : .clear, lineWidth: 2))
                            }.buttonStyle(.plain).accessibilityAddTraits(avatar == bird ? .isSelected : [])
                        }
                    }
                    Text("三位旅伴能力相同，选你喜欢的模样。").font(.caption).foregroundStyle(Color.muted)
                    Text("02  选择天空").font(.headline)
                    ForEach(BirdLevel.allCases, id: \.self) { item in
                        Button { level = item } label: {
                            HStack(spacing: 12) {
                                Text(String(format: "%02d", item.index + 1)).font(.system(size: 30, weight: .light, design: .rounded)).frame(width: 45)
                                VStack(alignment: .leading, spacing: 4) {
                                    Text("\(item.city) · \(item.title)").font(.headline)
                                    Text("\(item.centers.count) 道空隙 · \(item.lesson)").font(.caption)
                                    let best = archive.birdBest(level: item, difficulty: difficulty, mode: .camera)
                                    let demo = archive.birdBest(level: item, difficulty: difficulty, mode: .keyboard)
                                    Text("运动 \(best.stars)★ / \(best.score) 分   ·   试玩 \(demo.stars)★ / \(demo.score) 分").font(.caption2)
                                }
                                Spacer(minLength: 0)
                                Image(systemName: level == item ? "checkmark.circle.fill" : "circle")
                            }.padding(16).foregroundStyle(Color.hex(item.inkColor))
                                .background(LinearGradient(colors: item.sky.map { Color.hex($0) }, startPoint: .topLeading, endPoint: .bottomTrailing), in: RoundedRectangle(cornerRadius: Radius.panel))
                                .overlay(RoundedRectangle(cornerRadius: Radius.panel).stroke(level == item ? Color.ink : .clear, lineWidth: 2))
                        }.buttonStyle(.plain).accessibilityAddTraits(level == item ? .isSelected : [])
                    }
                    Text("03  选择难度").font(.headline)
                    Picker("难度", selection: $difficulty) { ForEach(BirdDifficulty.allCases, id: \.self) { Text($0.title).tag($0) } }.pickerStyle(.segmented)
                    Text(difficulty.rules + " · 碰撞清空连击").font(.callout)
                    Text("通关后：穿越全部障碍得 3 星，至少 80% 得 2 星，至少 60% 得 1 星。").font(.caption).foregroundStyle(Color.muted)
                    Text("04  带什么回家").font(.headline)
                    Picker("收集主题", selection: $collection) { ForEach(BirdCollection.allCases, id: \.self) { Text($0.title).tag($0) } }.pickerStyle(.segmented)
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 68))], spacing: 12) {
                        ForEach(BirdFood.allCases.filter { collection == .mixed || collection.foods.contains($0) || collection.reward(0) == $0 }, id: \.self) { food in
                            VStack(spacing: 4) {
                                art(food.asset).resizable().scaledToFit().frame(width: 46, height: 46)
                                Text(food.title).font(.caption)
                                Text("+\(food.points)").font(.caption2).foregroundStyle(Color.muted)
                            }.frame(maxWidth: .infinity)
                        }
                    }
                    Text("每道空隙都有 3 件小物，每 3 道出现红包或寄居蟹奖励。只需脸部入镜，坐着也能玩。").font(.caption).foregroundStyle(Color.muted)
                }.padding(.horizontal, 22).padding(.bottom, 24)
            }
            HStack(spacing: 18) {
                Button { launch(.keyboard) } label: {
                    #if os(macOS)
                    Text("键盘试玩")
                    #else
                    Text("触屏试玩")
                    #endif
                }.buttonStyle(.plain).font(.headline).padding(.horizontal, 20).padding(.vertical, 13)
                .overlay(Capsule().stroke(Color.ink.opacity(0.25), lineWidth: 1))
                Button { launch(.camera) } label: {
                    Label("开始头部飞行", systemImage: "bird.fill").font(.headline).padding(.horizontal, 20).padding(.vertical, 14).foregroundStyle(.white).background(Color.ink, in: Capsule())
                }.buttonStyle(.plain)
            }.frame(maxWidth: .infinity).padding(16).background(.regularMaterial)
        }.background(Color.paper).foregroundStyle(Color.ink)
        #if os(macOS)
        .frame(width: 640, height: 740)
        #endif
    }
}

struct BirdLifeBadge: View {
    let flight: BirdFlight
    var body: some View {
        HStack(spacing: 4) {
            if let total = flight.difficulty.lives, let left = flight.livesRemaining {
                ForEach(0..<total, id: \.self) { index in
                    Image(systemName: index < left ? "heart.fill" : "heart")
                        .foregroundStyle(index < left ? Color.red : Color.muted)
                }
            } else { Label("不限生命", systemImage: "infinity") }
        }.font(.system(size: 16, weight: .semibold))
            .accessibilityElement(children: .ignore).accessibilityLabel(flight.lifeLabel)
    }
}
