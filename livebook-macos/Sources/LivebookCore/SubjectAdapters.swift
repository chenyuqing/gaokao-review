import Foundation

public struct SubjectProfile: Sendable {
    public let subject: SubjectKind
    public let themeColor: String
    public let skyColor: String
    public let groundColor: String
    public let visualKind: String
    public let conceptTabTitle: String
    public let gameLabel: String
    public let gameTitle: String
    public let gamePrompt: String
    public let pinIcons: [String]
    public let sceneGuidance: String
    public let defaultControls: [ControlParam]
    public let preferredSpeechLang: String
}

public enum SubjectAdapters {
    public static func profile(for subject: SubjectKind) -> SubjectProfile {
        switch subject {
        case .chinese:
            return SubjectProfile(
                subject: .chinese,
                themeColor: "#0e8560",
                skyColor: "#d9ecf5",
                groundColor: "#8ec37a",
                visualKind: "literary_scene",
                conceptTabTitle: "核心意象与字词",
                gameLabel: "听句寻意境",
                gameTitle: "诗文寻境",
                gamePrompt: "听这段诵读或赏析，找出它对应的篇目意境与结构节点",
                pinIcons: ["BookOpen", "Sparkles", "Landmark", "Compass", "Feather"],
                sceneGuidance: "构建古典意象与文章结构 3D 舞台（如 mountain、pavilion、river、scroll、boat、tree），分段对应起承转合或意象层次，配古今字词/修辞概念与原文默写填空。",
                defaultControls: [
                    ControlParam(key: "layer", label: "意境层次", unit: "层", min: 1, max: 4, step: 1, value: 2),
                    ControlParam(key: "mist", label: "景深氛围", unit: "%", min: 0, max: 100, step: 10, value: 30)
                ],
                preferredSpeechLang: "zh-CN"
            )
        case .math:
            return SubjectProfile(
                subject: .math,
                themeColor: "#2e5fd6",
                skyColor: "#e8effb",
                groundColor: "#d8e3f3",
                visualKind: "geometry_lab",
                conceptTabTitle: "定理与公式",
                gameLabel: "听条件找步骤",
                gameTitle: "推演定位",
                gamePrompt: "听这段推导提示，在图谱中定位对应的几何元素或解题步骤",
                pinIcons: ["Compass", "Sigma", "Triangle", "Box", "Target"],
                sceneGuidance: "构建参数化立体几何/函数空间 3D 模型（如 axes、prism、cone、cylinder、sphere、plane、vector、curve），提供可调参数 controls（如高度 h、半径 r、倾角 angle），并分解推导步骤与例题填空。",
                defaultControls: [
                    ControlParam(key: "height", label: "高度 h", unit: "cm", min: 1.0, max: 5.0, step: 0.2, value: 2.8),
                    ControlParam(key: "angle", label: "夹角 θ", unit: "°", min: 15, max: 75, step: 5, value: 45)
                ],
                preferredSpeechLang: "zh-CN"
            )
        case .english:
            return SubjectProfile(
                subject: .english,
                themeColor: "#00855e",
                skyColor: "#b7e5ff",
                groundColor: "#99cc58",
                visualKind: "story_diorama",
                conceptTabTitle: "重点词汇",
                gameLabel: "听音找场景",
                gameTitle: "Where is it?",
                gamePrompt: "听这段英文朗读，点击图中对应的故事情境或地点",
                pinIcons: ["MapPin", "MessageCircle", "BookOpen", "Globe", "Sparkles"],
                sceneGuidance: "构建情境立体书 3D 舞台（如 building、character、tree、desk、animal、sign），逐句提供英文原文+中文译文，提取重点词汇与音标例句，生成课本原页选词填空与英文写作提示。",
                defaultControls: [
                    ControlParam(key: "spread", label: "立体展开度", unit: "%", min: 20, max: 100, step: 10, value: 100)
                ],
                preferredSpeechLang: "en-GB"
            )
        case .physics:
            return SubjectProfile(
                subject: .physics,
                themeColor: "#0f766e",
                skyColor: "#e6f2f5",
                groundColor: "#cfe0e6",
                visualKind: "physics_rig",
                conceptTabTitle: "定律与公式",
                gameLabel: "听现象找原理",
                gameTitle: "实验探测",
                gamePrompt: "听这段实验分析，找出图中对应的受力、光学或电路节点",
                pinIcons: ["Zap", "Gauge", "ArrowUpRight", "Compass", "FlaskConical"],
                sceneGuidance: "构建物理实验装置与矢量 3D 舞台（如 ramp、block、vector、wave、lens、coil、sphere），设置物理参数滑块 controls（如倾角 angle、初速度 velocity、磁感应强度 field），配合公式与实验原页填空。",
                defaultControls: [
                    ControlParam(key: "angle", label: "斜面倾角 θ", unit: "°", min: 10, max: 60, step: 5, value: 30),
                    ControlParam(key: "speed", label: "动作倍率", unit: "x", min: 0.5, max: 2.0, step: 0.25, value: 1.0)
                ],
                preferredSpeechLang: "zh-CN"
            )
        case .chemistry:
            return SubjectProfile(
                subject: .chemistry,
                themeColor: "#b45309",
                skyColor: "#fdf4e7",
                groundColor: "#eadcc9",
                visualKind: "molecule_lab",
                conceptTabTitle: "物质与方程式",
                gameLabel: "听反应找装置",
                gameTitle: "反应追踪",
                gamePrompt: "听这段反应现象描述，点击对应的分子结构或实验装置节点",
                pinIcons: ["Atom", "FlaskConical", "Flame", "Droplets", "Sparkles"],
                sceneGuidance: "构建分子球棍结构与实验装置 3D 模型（如 atom、bond、beaker、flask、crystal），支持反应温度/阶段参数调节，提炼化学方程式与实验原页填空。",
                defaultControls: [
                    ControlParam(key: "temp", label: "反应温度", unit: "℃", min: 20, max: 500, step: 20, value: 120),
                    ControlParam(key: "bondScale", label: "键长比例", unit: "x", min: 0.8, max: 1.6, step: 0.1, value: 1.0)
                ],
                preferredSpeechLang: "zh-CN"
            )
        case .biology:
            return SubjectProfile(
                subject: .biology,
                themeColor: "#15803d",
                skyColor: "#e6f6ec",
                groundColor: "#b6dfbe",
                visualKind: "bio_anatomy",
                conceptTabTitle: "结构与生理概念",
                gameLabel: "听功能找结构",
                gameTitle: "生命探秘",
                gamePrompt: "听这段生理机制说明，在图谱中找出对应的细胞器或生命过程",
                pinIcons: ["Dna", "Microscope", "Leaf", "HeartHandshake", "Activity"],
                sceneGuidance: "构建细胞/器官/生态分层 3D 模型（如 cell_membrane、nucleus、organelle、dna_helix、leaf_layer），支持剖面/阶段切换，搭配结构与功能配对及原页标注填空。",
                defaultControls: [
                    ControlParam(key: "split", label: "剖面展开", unit: "%", min: 0, max: 100, step: 10, value: 40),
                    ControlParam(key: "phase", label: "生理阶段", unit: "期", min: 1, max: 4, step: 1, value: 1)
                ],
                preferredSpeechLang: "zh-CN"
            )
        case .history:
            return SubjectProfile(
                subject: .history,
                themeColor: "#9a3412",
                skyColor: "#f7ede2",
                groundColor: "#d9c2a6",
                visualKind: "history_timeline",
                conceptTabTitle: "史实人物与制度",
                gameLabel: "听史料定年代",
                gameTitle: "时空定位",
                gamePrompt: "听这段历史叙述，点击时间轴与地图上对应的历史事件节点",
                pinIcons: ["Landmark", "ScrollText", "Clock", "Ship", "Flag"],
                sceneGuidance: "构建历史时空碑与演进沙盘 3D 舞台（如 timeline_pillar、arch、scroll、building、ship），按时间线串联历史背景、转折与影响，配备史料辨析题与年代/制度原页填空。",
                defaultControls: [
                    ControlParam(key: "era", label: "时代推进", unit: "幕", min: 1, max: 5, step: 1, value: 1)
                ],
                preferredSpeechLang: "zh-CN"
            )
        case .politics:
            return SubjectProfile(
                subject: .politics,
                themeColor: "#be123c",
                skyColor: "#fbeef2",
                groundColor: "#ebd6dc",
                visualKind: "concept_pillars",
                conceptTabTitle: "核心原理与考点",
                gameLabel: "听案例找原理",
                gameTitle: "逻辑辨析",
                gamePrompt: "听这段情境材料，点击逻辑树中对应的核心观点或制度模块",
                pinIcons: ["Scale", "Network", "ShieldCheck", "BookOpen", "Lightbulb"],
                sceneGuidance: "构建制度与哲学概念逻辑柱 3D 舞台（如 pillar、balance_scale、bridge、prism、book_card），将抽象概念转化为结构化因果与对比关系，配备材料选择题与关键词原页填空。",
                defaultControls: [
                    ControlParam(key: "balance", label: "对比权重", unit: "%", min: -50, max: 50, step: 10, value: 0)
                ],
                preferredSpeechLang: "zh-CN"
            )
        case .geography:
            return SubjectProfile(
                subject: .geography,
                themeColor: "#0369a1",
                skyColor: "#cbe9ff",
                groundColor: "#8ec593",
                visualKind: "geo_terrain",
                conceptTabTitle: "地理规律与区位",
                gameLabel: "听特征找区域",
                gameTitle: "地理定位",
                gamePrompt: "听这段地理特征描述，点击地图/剖面中对应的地形带或气候区",
                pinIcons: ["Globe", "Mountain", "CloudRain", "Compass", "Waves"],
                sceneGuidance: "构建地形地貌/地球公转/洋流气候 3D 沙盘（如 globe、terrain、ridge、river、cloud、arrow_flow），提供纬度/坡度/季节参数滑块 controls，配合读图题与区位因素原页填空。",
                defaultControls: [
                    ControlParam(key: "tilt", label: "黄赤交角/坡度", unit: "°", min: 0, max: 45, step: 5, value: 23.5),
                    ControlParam(key: "season", label: "季节/光照", unit: "季", min: 1, max: 4, step: 1, value: 2)
                ],
                preferredSpeechLang: "zh-CN"
            )
        }
    }

    public static func detectSubject(from title: String, sampleText: String) -> SubjectKind {
        let lowerTitle = title.lowercased()
        let lowerBody = String(sampleText.prefix(4000)).lowercased()
        let scores: [(SubjectKind, [String])] = [
            (.english, ["english", "unit ", "starter", "vocabulary", "grammar", "listening", "reading", "外研版", "人教版英语", "英语"]),
            (.math, ["math", "数学", "函数", "几何", "方程", "向量", "微积分", "三角", "概率", "立体几何", "导数", "不等式"]),
            (.physics, ["physics", "物理", "力学", "牛顿", "加速度", "电场", "磁场", "电路", "光学", "动能", "势能", "透镜"]),
            (.chemistry, ["chemistry", "化学", "分子", "原子", "离子", "氧化还原", "方程式", "摩尔", "溶液", "有机", "元素周期"]),
            (.biology, ["biology", "生物", "细胞", "基因", "遗传", "dna", "光合作用", "呼吸作用", "生态系统", "神经元", "减数分裂"]),
            (.history, ["history", "历史", "朝代", "革命", "条约", "工业革命", "公元", "史料", "变法", "文艺复兴", "战争"]),
            (.politics, ["politics", "政治", "思想政治", "道德与法治", "马克思主义", "社会主义", "辩证法", "唯物", "宪法", "公民", "生产力"]),
            (.geography, ["geography", "地理", "纬度", "气候", "洋流", "地形", "等高线", "季风", "农业区位", "工业区位", "地质"]),
            (.chinese, ["chinese", "语文", "古诗", "文言文", "散文", "修辞", "作者", "诗经", "唐诗", "宋词", "作文", "阅读理解"])
        ]
        var best: (SubjectKind, Int) = (.chinese, 0)
        for (subject, keywords) in scores {
            let score = keywords.reduce(0) { acc, kw in
                var add = 0
                if lowerTitle.contains(kw) { add += (kw == subject.rawValue || kw.count >= 4 ? 8 : 3) }
                if lowerBody.contains(kw) { add += (kw == subject.rawValue ? 4 : 1) }
                return acc + add
            }
            if score > best.1 { best = (subject, score) }
        }
        return best.1 > 0 ? best.0 : .chinese
    }
}
