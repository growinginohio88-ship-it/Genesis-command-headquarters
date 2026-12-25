package com.genesisentertainment.plantrecon.ui

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import com.genesisentertainment.botanical.diagnosis.PlantSign
import com.genesisentertainment.botanical.diagnosis.SoilFeel

// Small drawings of what each sign looks like. They are drawn, not photographed, so they stay sharp and add nothing to the download.
private val Leaf = Color(0xFF4F9D5C)
private val LeafDark = Color(0xFF2F7443)
private val Yellow = Color(0xFFE9C94B)
private val Brown = Color(0xFF8A5A2B)
private val Dark = Color(0xFF3B2C22)
private val Pot = Color(0xFFC9743F)
private val PotRim = Color(0xFFB2602F)
private val Soil = Color(0xFF6B4A2F)
private val Frost = Color(0xFF7DB8DB)
private val Sun = Color(0xFFF0B429)

/** Decorative: the label beside it says the same thing. */
@Composable
fun SignArt(sign: PlantSign, modifier: Modifier = Modifier) = Canvas(modifier) { art { sign(sign) } }

@Composable
fun SoilArt(feel: SoilFeel, modifier: Modifier = Modifier) = Canvas(modifier) { art { soil(feel) } }

/** Everything below is drawn on a 100 by 100 grid. */
private fun DrawScope.art(draw: DrawScope.() -> Unit) = scale(size.minDimension / 100f, Offset.Zero) { draw() }

private val leafShape = Path().apply {
    moveTo(50f, 6f); cubicTo(84f, 26f, 84f, 66f, 50f, 90f); cubicTo(16f, 66f, 16f, 26f, 50f, 6f); close()
}
private val sideVeins = Path().apply {
    for (y in listOf(34f, 50f, 66f)) { moveTo(50f, y); lineTo(68f, y - 12f); moveTo(50f, y); lineTo(32f, y - 12f) }
}

private fun DrawScope.veins(color: Color, width: Float = 2.4f) {
    drawLine(color, Offset(50f, 14f), Offset(50f, 98f), width * 1.4f, StrokeCap.Round)
    drawPath(sideVeins, color, style = Stroke(width, cap = StrokeCap.Round))
}

private fun DrawScope.leaf(fill: Color = Leaf, vein: Color = LeafDark, over: DrawScope.() -> Unit = {}) = rotate(24f, Offset(50f, 52f)) {
    drawPath(leafShape, fill); clipPath(leafShape) { over(); drawPath(sideVeins, vein, style = Stroke(2.4f, cap = StrokeCap.Round)) }
    drawLine(vein, Offset(50f, 14f), Offset(50f, 98f), 3.4f, StrokeCap.Round)
}

private fun DrawScope.dots(color: Color, radius: Float, vararg at: Pair<Float, Float>) = at.forEach { (x, y) -> drawCircle(color, radius, Offset(x, y)) }

private fun DrawScope.pot() {
    drawPath(Path().apply { moveTo(31f, 72f); lineTo(69f, 72f); lineTo(64f, 97f); lineTo(36f, 97f); close() }, Pot)
    drawRoundRect(PotRim, Offset(27f, 65f), Size(46f, 10f), androidx.compose.ui.geometry.CornerRadius(3f))
}

/** A leaf growing from [x], [y]; [angle] 0 points up, positive to the right. */
private fun DrawScope.sprig(x: Float, y: Float, angle: Float, length: Float, color: Color) = rotate(angle, Offset(x, y)) {
    drawPath(Path().apply { moveTo(x, y); quadraticTo(x + length * .42f, y - length * .5f, x, y - length); quadraticTo(x - length * .42f, y - length * .5f, x, y); close() }, color)
}

private fun DrawScope.stem(top: Float, color: Color = LeafDark) = drawLine(color, Offset(50f, 66f), Offset(50f, top), 3.6f, StrokeCap.Round)

private fun DrawScope.plant(low: Color = Leaf, high: Color = Leaf) {
    stem(24f)
    sprig(50f, 60f, 66f, 32f, low); sprig(50f, 60f, -66f, 32f, low)
    sprig(50f, 44f, 52f, 29f, high); sprig(50f, 44f, -52f, 29f, high); sprig(50f, 30f, 0f, 26f, high)
    pot()
}

private fun DrawScope.fly(x: Float, y: Float, wing: Color, body: Color) {
    drawOval(wing, Offset(x - 7f, y - 5f), Size(8f, 6f)); drawOval(wing, Offset(x - 1f, y - 5f), Size(8f, 6f)); drawOval(body, Offset(x - 1.8f, y - 4f), Size(3.6f, 9f))
}

private fun wavy(vararg p: Float) = Path().apply { moveTo(p[0], p[1]); for (i in 2 until p.size step 4) quadraticTo(p[i], p[i + 1], p[i + 2], p[i + 3]) }

private fun DrawScope.sign(sign: PlantSign) = when (sign) {
    PlantSign.WILTING -> {
        drawPath(wavy(50f, 66f, 49f, 22f, 64f, 24f, 76f, 26f, 78f, 40f), LeafDark, style = Stroke(3.6f, cap = StrokeCap.Round))
        sprig(78f, 38f, 176f, 26f, Leaf); sprig(62f, 25f, 160f, 27f, Leaf); sprig(50f, 44f, -152f, 28f, Leaf); sprig(51f, 34f, -140f, 24f, Leaf); pot()
    }
    PlantSign.AFTER_COLD -> {
        plant(Color(0xFF6D8B7C), Color(0xFF8FB3A6))
        for (a in listOf(0f, 60f, 120f)) rotate(a, Offset(82f, 20f)) { drawLine(Frost, Offset(82f, 5f), Offset(82f, 35f), 3.4f, StrokeCap.Round) }
    }
    PlantSign.AFTER_HEAT -> {
        plant(Color(0xFFB98A3E), Leaf); drawCircle(Sun, 10f, Offset(82f, 19f))
        for (i in 0 until 8) rotate(i * 45f, Offset(82f, 19f)) { drawLine(Sun, Offset(82f, 5f), Offset(82f, 1.5f), 3f, StrokeCap.Round) }
    }
    PlantSign.STUNTED -> { stem(56f); sprig(50f, 60f, 42f, 15f, Leaf); sprig(50f, 60f, -42f, 15f, Leaf); pot() }
    PlantSign.OLD_YELLOW -> plant(low = Yellow)
    PlantSign.NEW_YELLOW -> leaf(Color(0xFFF1D95F), LeafDark)
    PlantSign.PURPLE -> leaf(Color(0xFF7A4B80), Color(0xFF4F2C57))
    PlantSign.BROWN_EDGES -> leaf { drawPath(leafShape, Color(0xFFD9B45A), style = Stroke(26f)); drawPath(leafShape, Brown, style = Stroke(16f)) }
    PlantSign.SPOTS -> leaf {
        listOf(Triple(36f, 40f, 8f), Triple(64f, 34f, 6f), Triple(62f, 60f, 9f), Triple(41f, 66f, 6f)).forEach { (x, y, r) -> drawCircle(Yellow, r + 3.4f, Offset(x, y)); drawCircle(Dark, r, Offset(x, y)) }
    }
    PlantSign.PALE_DOTS -> leaf { for (i in 0 until 60) drawCircle(Color(0xFFF3F2C8), 1.7f, Offset(24f + (i * 37 % 53), 16f + (i * 23 % 67))) }
    PlantSign.SILVER -> leaf {
        listOf(30f to 40f, 58f to 30f, 57f to 58f, 34f to 62f).forEach { (x, y) -> drawLine(Color(0xFFE3EAE8), Offset(x, y), Offset(x + 13f, y - 9f), 5f, StrokeCap.Round); drawCircle(Dark, 1.3f, Offset(x + 5f, y + 4f)) }
    }
    PlantSign.TRAILS -> leaf { drawPath(wavy(30f, 34f, 46f, 26f, 42f, 40f, 34f, 54f, 56f, 48f, 76f, 42f, 64f, 62f, 54f, 74f, 42f, 70f), Color(0xFFF4F1CF), style = Stroke(5f, cap = StrokeCap.Round)) }
    PlantSign.CURLED -> {
        drawPath(Path().apply { moveTo(22f, 88f); cubicTo(12f, 40f, 40f, 6f, 74f, 14f); cubicTo(96f, 22f, 90f, 52f, 68f, 48f); cubicTo(58f, 45f, 62f, 33f, 70f, 36f); cubicTo(50f, 26f, 44f, 56f, 22f, 88f); close() }, Leaf)
        drawPath(wavy(22f, 88f, 26f, 34f, 66f, 25f, 82f, 26f, 78f, 40f), LeafDark, style = Stroke(3f, cap = StrokeCap.Round))
        drawLine(LeafDark, Offset(22f, 88f), Offset(17f, 97f), 3.6f, StrokeCap.Round)
    }
    PlantSign.BLACKENED -> leaf(Color(0xFF44473A), Color(0xFF23251D)) { drawPath(wavy(20f, 60f, 40f, 48f, 52f, 62f, 66f, 76f, 84f, 58f), Color(0xFF65705A), style = Stroke(9f)) }
    PlantSign.HOLES -> rotate(24f, Offset(50f, 52f)) {
        val bites = Path().apply { listOf(38f to 38f, 61f to 56f, 43f to 70f, 82f to 36f, 17f to 56f).forEachIndexed { i, (x, y) -> addOval(Rect(Offset(x, y), if (i < 3) 6.5f else 11f)) } }
        val left = Path().apply { op(leafShape, bites, PathOperation.Difference) }
        drawPath(left, Leaf); clipPath(left) { veins(LeafDark) }
    }
    PlantSign.LACY -> rotate(24f, Offset(50f, 52f)) {
        drawPath(leafShape, Leaf.copy(alpha = .16f)); drawPath(leafShape, Leaf, style = Stroke(3f)); veins(Leaf, 3f)
        clipPath(leafShape) { for (y in 14..86 step 12) drawPath(wavy(20f, y.toFloat(), 50f, y + 9f, 80f, y.toFloat()), Leaf, style = Stroke(1.5f)) }
    }
    PlantSign.SMALL_SOFT_BUGS -> leaf { }.also {
        listOf(40f to 38f, 50f to 32f, 57f to 42f, 46f to 49f, 60f to 53f, 51f to 60f, 39f to 58f).forEach { (x, y) ->
            drawOval(Color(0xFF2F5B23), Offset(x - 5.6f, y - 4.4f), Size(11.2f, 8.8f)); drawOval(Color(0xFFC9E27A), Offset(x - 4.6f, y - 3.4f), Size(9.2f, 6.8f))
        }
    }
    PlantSign.STICKY -> leaf { drawPath(wavy(16f, 34f, 34f, 22f, 52f, 34f, 70f, 46f, 86f, 32f), Color(0xFF2E3A2B).copy(alpha = .55f), style = Stroke(17f)) }.also {
        listOf(Triple(38f, 62f, 8f), Triple(60f, 58f, 6f), Triple(52f, 74f, 5f)).forEach { (x, y, r) -> drawCircle(Color(0xFFE7A93A), r, Offset(x, y)); drawCircle(Color.White.copy(alpha = .8f), r * .28f, Offset(x - r * .3f, y - r * .35f)) }
    }
    PlantSign.WHITE_FLIES -> leaf().also { listOf(36f to 40f, 58f to 34f, 50f to 56f, 66f to 58f, 40f to 70f).forEach { (x, y) -> fly(x, y, Color.White, Color(0xFFE8D98A)) } }
    PlantSign.DARK_FLIES -> {
        stem(38f); sprig(50f, 46f, 48f, 22f, Leaf); sprig(50f, 46f, -48f, 22f, Leaf); pot()
        listOf(18f to 58f, 83f to 56f, 25f to 38f, 78f to 32f).forEach { (x, y) -> fly(x, y, Color(0xFFA9B0AC), Dark) }
    }
    PlantSign.WEBBING -> {
        stem(12f); drawLine(LeafDark, Offset(50f, 66f), Offset(50f, 95f), 3.6f, StrokeCap.Round)
        sprig(50f, 74f, 62f, 40f, Leaf); sprig(50f, 74f, -62f, 40f, Leaf); sprig(50f, 34f, 58f, 32f, Leaf); sprig(50f, 34f, -58f, 32f, Leaf)
        val web = Color(0xFF9FB3AC)
        for (s in listOf(-1f, 1f)) {
            for (i in 0..4) drawLine(web, Offset(50f, 30f + i * 9f), Offset(50f + s * 34f, 18f + i * 10f), 1.3f)
            for (r in listOf(12f, 22f, 31f)) drawPath(wavy(50f + s * r, 29f - r * .3f, 50f + s * r * .8f, 42f, 50f + s * r, 64f - r * .2f), web, style = Stroke(1.3f))
        }
    }
    PlantSign.COTTON -> {
        drawLine(LeafDark, Offset(50f, 8f), Offset(50f, 95f), 5f, StrokeCap.Round); sprig(50f, 66f, 56f, 42f, Leaf); sprig(50f, 44f, -56f, 40f, Leaf)
        for ((x, y) in listOf(55f to 62f, 45f to 41f, 52f to 22f)) { dots(Color(0xFFB9C4BE), 8.6f, x to y); dots(Color.White, 5f, x - 3f to y - 2f, x + 3f to y - 2f, x to y + 3f, x to y - 4f) }
    }
    PlantSign.CATERPILLARS -> leaf().also {
        listOf(26f to 62f, 35f to 55f, 45f to 52f, 55f to 53f, 64f to 59f).forEach { (x, y) -> drawCircle(Color(0xFF5E7F1F), 8.4f, Offset(x, y)); drawCircle(Color(0xFFD5DB55), 6.6f, Offset(x, y)) }
        drawCircle(Color(0xFF7B3F1D), 7.6f, Offset(73f, 64f)); dots(Color.White, 1.6f, 75f to 62f); dots(Dark, 1.9f, 40f to 74f, 48f to 78f, 35f to 80f)
    }
    PlantSign.SLIME -> leaf().also {
        val path = wavy(12f, 74f, 34f, 84f, 42f, 60f, 52f, 34f, 88f, 40f)
        drawPath(path, Color(0xFFB7C6CC), style = Stroke(8f, cap = StrokeCap.Round)); drawPath(path, Color(0xFFF3F8F9), style = Stroke(3f, cap = StrokeCap.Round))
    }
    PlantSign.WHITE_POWDER -> leaf {
        for ((x, y) in listOf(36f to 36f, 60f to 42f, 44f to 60f, 62f to 66f, 50f to 24f)) { drawCircle(Color.White.copy(alpha = .45f), 12f, Offset(x, y)); drawCircle(Color.White.copy(alpha = .75f), 7.5f, Offset(x, y)) }
    }
    PlantSign.ORANGE_POWDER -> leaf { for (i in 0 until 17) drawCircle(Color(0xFFE2711D), 2.4f + i % 3, Offset(25f + (i * 31 % 50), 20f + (i * 19 % 58))) }
    PlantSign.BUMPS -> {
        drawLine(Color(0xFF6F8F4E), Offset(50f, 5f), Offset(50f, 96f), 15f, StrokeCap.Round); sprig(56f, 32f, 58f, 38f, Leaf); sprig(44f, 60f, -58f, 38f, Leaf)
        for ((x, y) in listOf(46f to 20f, 54f to 45f, 46f to 47f, 53f to 66f, 47f to 80f)) { drawOval(Dark, Offset(x - 6f, y - 4.6f), Size(12f, 9.2f)); drawOval(Color(0xFFA9713F), Offset(x - 5f, y - 4.2f), Size(9.6f, 6.6f)) }
    }
    PlantSign.MUSHY -> {
        drawLine(Leaf, Offset(50f, 14f), Offset(50f, 42f), 8f, StrokeCap.Round); sprig(50f, 30f, 60f, 32f, Leaf); sprig(50f, 30f, -60f, 32f, Yellow)
        drawRect(Soil.copy(alpha = .28f), Offset(8f, 54f), Size(84f, 42f)); drawLine(Soil, Offset(8f, 54f), Offset(92f, 54f), 3f, StrokeCap.Round)
        drawLine(Dark, Offset(50f, 42f), Offset(50f, 66f), 11f, StrokeCap.Round)
        for (p in listOf(wavy(50f, 66f, 38f, 70f, 26f, 86f), wavy(50f, 66f, 48f, 80f, 44f, 92f), wavy(50f, 66f, 56f, 78f, 62f, 91f), wavy(50f, 66f, 64f, 68f, 77f, 82f))) drawPath(p, Dark, style = Stroke(4.4f, cap = StrokeCap.Round))
    }
    PlantSign.FRUIT_BOTTOM -> {
        val fruit = Path().apply { addOval(Rect(12f, 24f, 88f, 94f)) }
        drawPath(fruit, Color(0xFFD8432B)); clipPath(fruit) { drawOval(Color(0xFF8E3A22), Offset(24f, 70f), Size(52f, 34f)); drawOval(Dark, Offset(30f, 75f), Size(40f, 28f)) }
        drawOval(Color.White.copy(alpha = .35f), Offset(24f, 38f), Size(12f, 18f)); drawLine(LeafDark, Offset(50f, 27f), Offset(52f, 9f), 5f, StrokeCap.Round)
        for (a in listOf(-100f, -55f, 55f, 100f)) sprig(50f, 26f, a, 23f, Leaf)
    }
}

private fun DrawScope.soil(feel: SoilFeel) {
    val ground = Path().apply { moveTo(6f, 50f); quadraticTo(50f, 40f, 94f, 50f); lineTo(94f, 84f); quadraticTo(94f, 94f, 84f, 94f); lineTo(16f, 94f); quadraticTo(6f, 94f, 6f, 84f); close() }
    drawPath(ground, when (feel) { SoilFeel.DRY -> Color(0xFFC9A26B); SoilFeel.SOGGY -> Color(0xFF4B3525); else -> Soil })
    when (feel) {
        SoilFeel.DRY -> for (p in listOf(floatArrayOf(28f, 47f, 34f, 60f, 26f, 72f, 32f, 84f, 28f, 94f), floatArrayOf(58f, 45f, 52f, 58f, 62f, 68f, 56f, 80f, 62f, 94f), floatArrayOf(26f, 72f, 44f, 66f, 62f, 68f), floatArrayOf(60f, 62f, 76f, 56f, 94f, 66f)))
            drawPath(Path().apply { moveTo(p[0], p[1]); for (i in 2 until p.size step 2) lineTo(p[i], p[i + 1]) }, Color(0xFF7D5A2E), style = Stroke(2.8f, cap = StrokeCap.Round))
        SoilFeel.MOIST -> { dots(Color(0xFF8A6444), 3f, 24f to 64f, 42f to 74f, 60f to 62f, 76f to 78f, 30f to 84f); drop(50f, 24f, 1f) }
        SoilFeel.SOGGY -> {
            clipPath(ground) { drawRect(Color(0xFF5BA3CC), Offset(0f, 40f), Size(100f, 24f)); drawPath(wavy(6f, 64f, 18f, 58f, 28f, 64f, 40f, 70f, 50f, 64f, 62f, 58f, 72f, 64f, 84f, 70f, 94f, 64f), Color(0xFF9CCDE6), style = Stroke(3f)) }
            drop(28f, 24f, .8f); drop(52f, 18f, 1f); drop(76f, 26f, .8f)
        }
        SoilFeel.UNKNOWN -> Unit
    }
}

private fun DrawScope.drop(x: Float, y: Float, s: Float) = translate(x, y) {
    scale(s, Offset.Zero) { drawPath(Path().apply { moveTo(0f, -15f); cubicTo(8f, -5f, 11f, 1f, 11f, 5f); cubicTo(11f, 19f, -11f, 19f, -11f, 5f); cubicTo(-11f, 1f, -8f, -5f, 0f, -15f); close() }, Color(0xFF4C9BC9)) }
}
