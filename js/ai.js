/**
 * 在正常对战中根据已亮出的蓄力提示和反应时间出招
 * @author 何齐龙
 * @date 2026/12/30 10:13
 * @param dt 本次推进的秒数
 */
function think(dt) {
    const bot = cats[1]
    if (bot.rest > 0) {
        return
    }
    if (bot.held >= 0) {
        if (bot.held >= bot.target) {
            release(1)
        }
        return
    }

    // 每次抢吴窗口只判断一次，困难模式也需要等待反应时间
    if (cats[0].held >= .8 && cats[0].held < 1.5 && !bot.observed) {
        bot.observed = true
        if (Math.random() < [.08,.32,.64][level]) {
            bot.wait = .18 + Math.random() * .21
            bot.interrupt = true
        }
    }
    // 多次听见连续短叫才停下来装聋，蓄力反击时仍有机会抢吴
    if (!bot.interrupt && stats.quick >= [5,3,2][level] && elapsed - stats.lastTap < 1.1 && bot.rage < 100) {
        return
    }
    bot.wait -= dt
    if (bot.wait > 0) {
        return
    }
    const roll = Math.random()
    if (bot.interrupt) {
        bot.target = .07
    } else if (roll < [.31,.18,.07][level]) {
        bot.target = .12
    } else if (roll < [.65,.52,.32][level]) {
        bot.target = .33 + Math.random() * .4
    } else if (roll < [.79,.78,.58][level]) {
        bot.target = .87 + Math.random() * .54
    } else if (roll < [.93,.97,1][level]) {
        bot.target = 1.53 + Math.random() * .23
    } else {
        bot.target = 2.3
    }
    bot.interrupt = false
    bot.wait = [.65,.32,.14][level] + Math.random() * [.95,.65,.44][level]
    press(1)
}
