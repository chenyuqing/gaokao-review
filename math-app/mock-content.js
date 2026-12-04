/* Original, worked paper available without waiting for model generation. */
(function(root,factory){const p=factory();if(typeof module==='object'&&module.exports)module.exports=p;else root.MathMockPaper=p;})(globalThis,function(){
'use strict';
const qs=[];
function add(number,type,points,nodeId,stem,answer,solution,method,extra={}){qs.push({number,type,points,nodeId,stem,answer,solution,method:{signal:method[0],steps:method[1],why:method[2],pitfall:method[3],transfer:method[4]},...extra});}
add(1,'single',5,'range',String.raw`设 $A=\{x\mid x^2-3x-4<0\}$，$B=\{x\mid \log_2(x-1)\leq1\}$，则 $A\cap B$ 为`,'B',String.raw`因式分解得 $(x-4)(x+1)<0$，故 $A=(-1,4)$。对数要求 $x>1$，且底数 $2>1$，所以 $x-1\leq2$，即 $B=(1,3]$。取交集得到 $(1,3]$。`,['遇到交集与对数，先各自确定合法范围。','解不等式 → 检查定义域 → 在数轴上取公共区间。','对数的单调性只在真数为正时可用。','不要漏掉 $x>1$，端点3可以取到。','若底数改成 $1/2$，解对数不等式时方向反转。'],{options:['$[-1,3]$','$(1,3]$','$(1,4)$','$(3,4)$'],correct:[1]});
add(2,'single',5,'complex',String.raw`复数 $z=\dfrac{1+2i}{1-i}$ 的虚部是`,'C',String.raw`分子分母同乘 $1+i$：$z=\dfrac{(1+2i)(1+i)}2=\dfrac{-1+3i}2$。虚部是实数 $3/2$。`,['分母含虚数单位，使用共轭消去虚部。','乘共轭 → 展开并代入 $i^2=-1$ → 区分实部和虚部。','$(a+bi)(a-bi)=a^2+b^2$，分母变成实数。','虚部是 $3/2$，不是 $3i/2$。','若求模，可直接用商的模等于模的商复核。'],{options:['$-1/2$','$1/2$','$3/2$','$3i/2$'],correct:[2]});
add(3,'single',5,'dot',String.raw`向量 $\boldsymbol a=(1,2)$，$\boldsymbol b=(2,t)$。若 $\boldsymbol a\perp\boldsymbol b$，则 $t=$`,'A',String.raw`垂直等价于数量积为0：$1\times2+2t=0$，解得 $t=-1$。`,['出现垂直与坐标，优先转成数量积等于零。','写数量积 → 解参数 → 代回复核。','两向量均非零，夹角余弦为0正好表示垂直。','不要把平行的坐标比例关系用于垂直。','若求平行，则改用行列式 $t-4=0$。'],{options:['$-1$','$1$','$-2$','$4$'],correct:[0]});
add(4,'single',5,'arithmetic',String.raw`等差数列 $\{a_n\}$ 中，$a_2=5$，$a_5=14$，则前8项和 $S_8=$`,'D',String.raw`$a_5-a_2=3d=9$，得 $d=3$；$a_1=5-3=2$，$a_8=2+7\times3=23$。故 $S_8=8(2+23)/2=100$。`,['给出两个不同序号的项，可先相减消去首项。','求公差 → 求首末项 → 用项数乘首末平均值。','等差的结构使每对对称项的和相同。','项序差是 $5-2=3$，不是5。','若已知的两项序号和为9，可直接确定 $a_1+a_8$。'],{options:['$88$','$92$','$96$','$100$'],correct:[3]});
add(5,'single',5,'trig-transform',String.raw`函数 $f(x)=\sin x+\sqrt3\cos x$ 的最大值为`,'B',String.raw`$f(x)=2\sin(x+\pi/3)$。由于 $\sin$ 的最大值是1且可以取到，$f$ 的最大值是2。`,['同角的正弦与余弦相加，适合合成为一个三角函数。',String.raw`求振幅 $\sqrt{1^2+(\sqrt3)^2}$ → 确定相位 → 检查能否取到峰值。`,'合成后函数的幅度由系数向量的长度决定。','不能把两项各自最大值直接相加；二者不同时取最大。','若限定区间，合成后还需检查峰值是否落在区间内。'],{options:[String.raw`$1+\sqrt3$`,'$2$',String.raw`$\sqrt3$`,'$1$'],correct:[1]});
add(6,'single',5,'distributions',String.raw`一次试验成功概率为 $1/3$。独立重复3次，恰好成功1次的概率为`,'C',String.raw`设成功次数 $X\sim B(3,1/3)$。$P(X=1)=\binom31(1/3)(2/3)^2=4/9$。`,['固定次数、独立、每次成功概率不变，符合二项试验。','先确认模型 → 选成功所在位置 → 乘各次概率。','成功发生在3个不同位置的事件互斥，应求和。','漏掉组合系数会把任意一次成功误算成指定一次成功。','若每次概率不同，必须分别列举各位置，不能直接套二项分布。'],{options:['$1/9$','$2/9$','$4/9$','$8/27$'],correct:[2]});
add(7,'single',5,'conic',String.raw`椭圆 $\dfrac{x^2}{9}+\dfrac{y^2}{4}=1$ 的离心率为`,'A',String.raw`$a=3,b=2,c=\sqrt{a^2-b^2}=\sqrt5$，离心率 $e=c/a=\sqrt5/3$。`,['椭圆标准方程直接给出半轴平方。','比较分母 → 确定 $a,b$ → 求 $c$ → 计算 $c/a$。','椭圆满足 $a^2=b^2+c^2$，且 $0<e<1$。','分母是半轴的平方，不能把9当成 $a$。','长轴转向时，最大分母仍对应 $a^2$。'],{options:[String.raw`$\sqrt5/3$`,'$2/3$',String.raw`$\sqrt5/2$`,'$5/9$'],correct:[0]});
add(8,'single',5,'parameter',String.raw`若对所有实数 $x$，都有 $e^x-ax\geq0$，则实数 $a$ 的取值范围为`,'D',String.raw`若 $a<0$，当 $x\to-\infty$ 时 $e^x-ax\to-\infty$，不满足。$a=0$ 满足。对 $a>0$，$x\leq0$ 时显然满足；$x>0$ 时要求 $a\leq e^x/x$。令 $g(x)=e^x/x$，则 $g'(x)=e^x(x-1)/x^2$，其最小值是 $g(1)=e$。故 $a\in[0,e]$。`,['出现参数与“对所有实数”，先按符号分区间。','排除负参数 → 处理零点及负半轴 → 正半轴分离参数求最值。','恒成立约束取的是所有上界中最小的一个。','直接除以 $x$ 会漏掉负区间的不等号方向及 $x=0$。','若仅要求 $x>0$，参数的下界0将不再必要。'],{options:[String.raw`$(-\infty,e]$`,'$(0,e)$',String.raw`$[0,+\infty)$`,'$[0,e]$'],correct:[3]});
add(9,'multiple',6,'derivative',String.raw`设 $f(x)=x^3-3x$，下列结论正确的是`,'ACD',String.raw`$f(-x)=-f(x)$，A正确。$f'(x)=3(x^2-1)$，在 $(-1,1)$ 为负，B错误。$x=-1$ 为极大值点，极大值为2，C正确；在三个单调区间上，水平线 $y=m$ 各交一次当且仅当 $-2<m<2$，D正确。`,['函数性质混合判断，先建立一张导数符号表。','查奇偶 → 求临界点 → 确定单调与极值 → 数交点。','同一张图能统一解释极值与方程根的数量。',String.raw`极大值并非全局最大值；临界高度 $m=\pm2$ 只有两个不同实根。`,'若问三个根的和，可结合韦达，得到0。'],{options:['$f$ 是奇函数',String.raw`$f$ 在 $\mathbb R$ 上严格递增`,'$f$ 的极大值为2','方程 $f(x)=m$ 有三个不同实根当且仅当 $-2<m<2$'],correct:[0,2,3]});
add(10,'multiple',6,'variance',String.raw`一组数据为 $1,2,3,4$，方差按 $s^2=\frac14\sum_{i=1}^4(x_i-\bar x)^2$ 计算。下列正确的是`,'ABD',String.raw`均值为 $5/2$。离差平方和为 $9/4+1/4+1/4+9/4=5$，故方差为 $5/4$。平移不改变方差；所有数据乘2，离差也乘2，方差乘4变成5。故A、B、D正确。`,['数据整体平移或缩放，先看离差怎样变化。','算原均值和方差 → 平移只改均值 → 缩放让方差乘倍率平方。','方差衡量围绕均值的波动，平移抵消在离差中。','本题分母是4，不是用于无偏估计的3。','若变成 $y=2x+3$，均值是8，方差仍为5。'],{options:['均值为 $5/2$','方差为 $5/4$','每个数加3后，方差为 $17/4$','每个数乘2后，方差为5'],correct:[0,1,3]});
add(11,'multiple',6,'dot',String.raw`单位向量 $\boldsymbol a,\boldsymbol b$ 的夹角为 $60^\circ$。下列正确的是`,'ABC',String.raw`$\boldsymbol a\cdot\boldsymbol b=\cos60^\circ=1/2$。$|\boldsymbol a+\boldsymbol b|^2=1+1+1=3$，$|\boldsymbol a-\boldsymbol b|^2=1+1-1=1$。$(\boldsymbol a+\boldsymbol b)\cdot(\boldsymbol a-\boldsymbol b)=|\boldsymbol a|^2-|\boldsymbol b|^2=0$。故A、B、C正确。`,['已知长度与夹角，展开平方可避免求坐标。','先求数量积 → 展开和差的模平方 → 检查垂直。','数量积的分配律把向量几何转成标量运算。','模不能像普通数一样直接相加减。','若两向量长度不同，和与差一般不再垂直。'],{options:[String.raw`$\boldsymbol a\cdot\boldsymbol b=1/2$`,String.raw`$|\boldsymbol a+\boldsymbol b|=\sqrt3$`,String.raw`$\boldsymbol a+\boldsymbol b$ 与 $\boldsymbol a-\boldsymbol b$ 垂直`,String.raw`$|\boldsymbol a-\boldsymbol b|=\sqrt3$`],correct:[0,1,2]});
add(12,'fill',5,'counting',String.raw`$(x+1/x)^6$ 的展开式中，常数项为____。`,'20',String.raw`通项为 $\binom6k x^{6-k}(1/x)^k=\binom6k x^{6-2k}$。常数项要求 $6-2k=0$，故 $k=3$，系数为 $\binom63=20$。`,['指定幂次的项，先写展开式通项。','设选中第二项的次数 $k$ → 合并指数 → 令指数为0。','组合数记录从6个因子中选择3个倒数项的方式数。','常数项的指数是0，系数不是0。','换成 $(x^2+1/x)^6$ 时，指数方程变为 $12-3k=0$。'],{accepted:['20']});
add(13,'fill',5,'line-circle',String.raw`直线 $x+y=2$ 被圆 $x^2+y^2=4$ 截得的弦长为____。`,String.raw`$2\sqrt2$`,String.raw`圆心到直线距离 $d=2/\sqrt2=\sqrt2$，半径 $r=2$。半弦长为 $\sqrt{r^2-d^2}=\sqrt2$，弦长为 $2\sqrt2$。`,['圆与直线求弦长，优先用圆心距离。','求半径 → 点到线距离 → 勾股求半弦 → 乘2。','圆心到弦的垂线平分弦。',String.raw`勾股所得是半弦长；也要先检查 $d\leq r$。`,String.raw`若直线改为 $x+y=k$，相交条件是 $|k|<2\sqrt2$。`],{accepted:['2√2','2sqrt(2)',String.raw`2\sqrt2`,String.raw`2\sqrt{2}`,'√8']});
add(14,'fill',5,'geometric',String.raw`数列满足 $a_1=2$，$a_{n+1}=2a_n+1$，则 $a_5=$____。`,'47',String.raw`令 $b_n=a_n+1$，则 $b_{n+1}=2b_n$ 且 $b_1=3$。所以 $a_n=3\cdot2^{n-1}-1$，$a_5=47$。也可逐项得到 $2,5,11,23,47$。`,['一次递推多出常数，尝试平移为等比数列。','找固定点 $-1$ → 两侧加1 → 用等比通项 → 还原。','平移消去常数项，使相邻项之比固定。','新数列首项是3，不是2。',String.raw`对 $a_{n+1}=qa_n+c$，当 $q\ne1$ 时平移固定点 $c/(1-q)$。`],{accepted:['47']});
add(15,'written',13,'triangle',String.raw`在 $\triangle ABC$ 中，边 $a,b,c$ 分别对应角 $A,B,C$。已知 $a=3,b=5,C=60^\circ$。

（1）求 $c$；（2）求三角形面积；（3）求 $\cos A$。`,String.raw`（1）$\sqrt{19}$；（2）$15\sqrt3/4$；（3）$7/(2\sqrt{19})$。`,String.raw`（1）两边与夹角已知，用余弦定理：$c^2=3^2+5^2-2\cdot3\cdot5\cos60^\circ=19$，故 $c=\sqrt{19}$。

（2）面积 $S=\frac12 ab\sin C=15\sqrt3/4$。

（3）再用余弦定理，$\cos A=\frac{b^2+c^2-a^2}{2bc}=\frac{25+19-9}{10\sqrt{19}}=\frac7{2\sqrt{19}}$。结果在 $(0,1)$，与 $a$ 为最短边、$A$ 为锐角相符。`,['两边和夹角是余弦定理及面积公式的直接信号。','先补齐第三边 → 求面积 → 用角的对边写余弦式。','每一步都复用已知量，避免先算角度带入近似值。',String.raw`求 $\cos A$ 时，分子减的是 $a^2$。`,'若给的是两边和非夹角，应警惕正弦定理的两解情形。'],{rubric:[{points:4,description:'正确建立余弦定理式并求得 c=√19。'},{points:4,description:'正确使用含夹角的面积公式，得到15√3/4。'},{points:5,description:'正确对应角A与对边a，列余弦定理并得到7/(2√19)。'}]});
add(16,'written',15,'sum',String.raw`数列 $\{a_n\}$ 满足 $a_1=1$，$a_{n+1}=2a_n+1$。

（1）求 $a_n$；（2）令 $b_n=\dfrac{n}{a_n+1}$，求 $T_n=\sum_{k=1}^n b_k$。`,String.raw`$a_n=2^n-1$；$T_n=2-(n+2)/2^n$。`,String.raw`（1）$a_{n+1}+1=2(a_n+1)$，新数列首项为2，故 $a_n+1=2^n$。

（2）$b_n=n/2^n$。写出 $T_n=1/2+2/2^2+\cdots+n/2^n$，再乘 $1/2$ 并相减：
$$T_n-\frac12T_n=\left(\frac12+\frac1{2^2}+\cdots+\frac1{2^n}\right)-\frac n{2^{n+1}}=1-\frac1{2^n}-\frac n{2^{n+1}}.$$
因此 $T_n=2-(n+2)/2^n$。代入 $n=1$ 得 $1/2$，验证首项。`,['通项是序号乘等比因子，适合错位相减。','先把递推平移成等比 → 得到 $n/2^n$ → 乘公比后对齐相减。','错位后相邻整数系数之差为1，剩下一个等比和。','相减时首尾项不成对，末尾的 $-n/2^{n+1}$ 不能漏。','遇到 $n^2q^n$，可继续错位相减降低多项式次数。'],{rubric:[{points:4,description:'构造an+1为等比数列，并求出an=2^n−1。'},{points:4,description:'得到bn=n/2^n，正确写出Tn与Tn/2的错位相减关系。'},{points:7,description:'保留首尾项，正确求等比和并化简为Tn=2−(n+2)/2^n，或给出等价严谨推导。'}]});
add(17,'written',15,'conditional',String.raw`甲、乙各完成一次测验，甲通过的概率为 $4/5$，乙通过的概率为 $3/5$，两人的结果相互独立。

（1）求恰有一人通过的概率；（2）已知至少一人通过，求甲通过的条件概率；（3）设 $X$ 为通过人数，求 $X$ 的分布列和数学期望。`,String.raw`（1）$11/25$；（2）$20/23$；（3）$P(X=0,1,2)$ 依次为 $2/25,11/25,12/25$，$E(X)=7/5$。`,String.raw`（1）两种互斥情形：$\frac45\frac25+\frac15\frac35=11/25$。

（2）至少一人通过的概率为 $1-\frac15\frac25=23/25$。甲通过必然意味着至少一人通过，所以条件概率为 $\frac{4/5}{23/25}=20/23$。

（3）$X=0,1,2$ 的概率分别是 $2/25,11/25,12/25$，合计为1。$E(X)=0\cdot2/25+1\cdot11/25+2\cdot12/25=7/5$。`,['“已知至少一人”意味着样本空间已经改变。','先画四种结果 → 求事件概率 → 以条件事件归一化 → 列完整分布。','条件概率的分母是已知事件的概率，分子是两个事件的交。','两人的通过率不同，不能将X直接写成参数相同的二项分布。','若不再独立，联合概率不能直接用乘积，需要新的条件。'],{rubric:[{points:5,description:'列出仅甲通过和仅乙通过两种互斥情形，得到11/25。'},{points:5,description:'算出至少一人通过为23/25，用条件概率得到20/23。'},{points:5,description:'完整列出X为0、1、2的概率2/25、11/25、12/25，并求期望7/5。'}]});
add(18,'written',17,'angle',String.raw`在空间直角坐标系中，$A(0,0,0)$，$B(2,0,0)$，$C(0,2,0)$，$P(0,0,2)$，$M$ 是 $BC$ 的中点。

（1）证明 $AM\perp BC$；（2）求直线 $PM$ 与平面 $ABC$ 所成角的正弦值；（3）求平面 $PAB$ 与平面 $PBC$ 所成锐二面角的余弦值。`,String.raw`（1）数量积为0；（2）$\sqrt6/3$；（3）$\sqrt3/3$。`,String.raw`（1）$M=(1,1,0)$，$\overrightarrow{AM}=(1,1,0)$，$\overrightarrow{BC}=(-2,2,0)$，数量积为0，且两直线相交于M，故垂直。

（2）$\overrightarrow{PM}=(1,1,-2)$，平面ABC的法向量为 $(0,0,1)$。线面角正弦为 $|{-2}|/\sqrt6=\sqrt6/3$。

（3）平面PAB为 $y=0$，法向量 $\boldsymbol n_1=(0,1,0)$。平面PBC为 $x+y+z=2$，法向量 $\boldsymbol n_2=(1,1,1)$。锐二面角余弦等于法向量夹角余弦的绝对值，得 $1/\sqrt3=\sqrt3/3$。`,['坐标已经给出，直接用方向向量和法向量。','中点坐标 → 点积证垂直 → 线面角用法向量 → 面面角用两个法向量。','线面角与方向向量和法向量的锐夹角互余，因此用正弦。','不能将线面角的余弦与法向量夹角余弦混同。','若问指定内二面角而非锐角，要根据几何位置判断取补角与否。'],{rubric:[{points:5,description:'求出M，写出AM与BC向量，数量积为0并完成垂直证明。'},{points:6,description:'给出PM方向与ABC法向量，正确使用线面角正弦公式得到√6/3。'},{points:6,description:'求出PAB和PBC两个法向量，计算锐二面角余弦为√3/3。'}]});
add(19,'written',17,'parameter',String.raw`设 $f_a(x)=\ln x-ax+1$，$x>0$。

（1）当 $a=1$ 时，求函数最大值；（2）求使 $f_a(x)\leq0$ 对所有 $x>0$ 恒成立的 $a$ 的范围；（3）当 $0<a<1$ 时，证明方程 $f_a(x)=0$ 有两个不同实根 $x_1<x_2$，且 $x_1+x_2>2/a$。`,String.raw`（1）最大值0，在 $x=1$ 取到；（2）$a\geq1$；（3）两根存在且和严格大于 $2/a$。`,String.raw`（1）$f'_1(x)=1/x-1$，先正后负，故最大值为 $f_1(1)=0$。

（2）若 $a\leq0$，当 $x\to+\infty$ 时 $f_a(x)\to+\infty$，不满足。若 $a>0$，最大值在 $x=1/a$ 取得，等于 $-\ln a$。要求最大值不大于0，得到 $a\geq1$。

（3）$0<a<1$ 时，最大值 $-\ln a>0$，函数在 $(0,1/a)$ 严格递增、在 $(1/a,+\infty)$ 严格递减，两端极限均为 $-\infty$，故恰有两根。

令 $y=ax$，根方程变成 $g(y)=\ln y-y+1-\ln a=0$。两根满足 $0<y_1<1<y_2$。设 $y_1=1-t$，$0<t<1$。比较对称两点：
$$g(1+t)-g(1-t)=\ln\frac{1+t}{1-t}-2t.$$
记右端为 $h(t)$，$h(0)=0$，$h'(t)=2/(1-t^2)-2=2t^2/(1-t^2)>0$，所以 $g(1+t)>g(1-t)=0$。由于g在 $(1,+\infty)$ 严格递减，第二根 $y_2>1+t$。因此 $y_1+y_2>2$，还原得 $x_1+x_2>2/a$。`,['恒成立问最值；两根和的不等式可以转成对称点的函数值比较。','先按参数符号分类 → 建导数符号表 → 用最大值确定范围 → 缩放消去根的位置参数 → 比较对称点。','严格单调把函数值大小转成根位置大小，避免求不出的显式根。','只说明极大值为正还不够，必须交代两端行为与单调性才能确定恰有两根。','遇到 $x_1+x_2$ 与极值点两倍的比较，可尝试围绕极值点构造对称点。'],{rubric:[{points:4,description:'a=1时导数符号正确，得到x=1处最大值0。'},{points:6,description:'排除a≤0，对a>0求最大值−ln a，得到并说明a≥1的充要性。'},{points:3,description:'0<a<1时结合极大值、两端极限及两段严格单调证明恰有两根。'},{points:4,description:'通过缩放与对称点比较或其他严格论证证明x1+x2>2/a。'}]});
return {id:'method-paper-01',title:'方法应用 · 原创模拟卷 01',source:'builtin',createdAt:0,minutes:120,total:150,questions:qs};
});
