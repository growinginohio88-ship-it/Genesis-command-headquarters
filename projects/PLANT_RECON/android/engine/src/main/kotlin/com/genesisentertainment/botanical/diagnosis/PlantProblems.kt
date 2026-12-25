package com.genesisentertainment.botanical.diagnosis

/** Where on the plant a sign shows; groups the choices on screen. */
enum class SignGroup(val label: String) {
    WHOLE("Whole plant"), LEAVES("Leaves"), BUGS("Bugs and residue"), STEMS_FRUIT("Stems, roots and fruit")
}

/** Something a person can see without tools. */
enum class PlantSign(val group: SignGroup, val label: String) {
    WILTING(SignGroup.WHOLE, "Drooping or wilting"),
    AFTER_COLD(SignGroup.WHOLE, "Damaged after a cold night"),
    AFTER_HEAT(SignGroup.WHOLE, "Damaged after hot, windy weather"),
    STUNTED(SignGroup.WHOLE, "Barely growing"),
    OLD_YELLOW(SignGroup.LEAVES, "Lower, older leaves yellow"),
    NEW_YELLOW(SignGroup.LEAVES, "New leaves yellow, veins green"),
    PURPLE(SignGroup.LEAVES, "Older leaves dark or purple"),
    BROWN_EDGES(SignGroup.LEAVES, "Brown, crispy edges"),
    SPOTS(SignGroup.LEAVES, "Brown or black spots"),
    PALE_DOTS(SignGroup.LEAVES, "Tiny pale dots"),
    SILVER(SignGroup.LEAVES, "Silvery streaks"),
    TRAILS(SignGroup.LEAVES, "Winding trails inside"),
    CURLED(SignGroup.LEAVES, "Curled or twisted"),
    BLACKENED(SignGroup.LEAVES, "Black, limp or soaked-looking"),
    HOLES(SignGroup.LEAVES, "Holes or chewed edges"),
    LACY(SignGroup.LEAVES, "Eaten down to the veins"),
    SMALL_SOFT_BUGS(SignGroup.BUGS, "Clusters of tiny soft bugs"),
    STICKY(SignGroup.BUGS, "Sticky or sooty film"),
    WHITE_FLIES(SignGroup.BUGS, "Tiny white flies"),
    DARK_FLIES(SignGroup.BUGS, "Tiny dark flies near soil"),
    WEBBING(SignGroup.BUGS, "Fine webbing"),
    COTTON(SignGroup.BUGS, "White cottony tufts"),
    CATERPILLARS(SignGroup.BUGS, "Caterpillars or droppings"),
    SLIME(SignGroup.BUGS, "Shiny slime trails"),
    WHITE_POWDER(SignGroup.BUGS, "White powder on leaves"),
    ORANGE_POWDER(SignGroup.BUGS, "Orange powder or bumps"),
    BUMPS(SignGroup.STEMS_FRUIT, "Small bumps stuck to stems"),
    MUSHY(SignGroup.STEMS_FRUIT, "Mushy stem or dark, soft roots"),
    FRUIT_BOTTOM(SignGroup.STEMS_FRUIT, "Dark, sunken fruit bottoms"),
}

/** What the soil feels like about two inches down. */
enum class SoilFeel(val label: String) { UNKNOWN("Not sure"), DRY("Dry"), MOIST("Moist"), SOGGY("Soggy") }

data class ProblemSource(val title: String, val url: String)

/**
 * A common plant problem. [strong] signs point to it on their own; [supporting] signs only add weight.
 * The text is paraphrased from the cited university extension pages.
 */
data class PlantProblem(
    val id: String,
    val name: String,
    val type: CauseType,
    val strong: Set<PlantSign>,
    val supporting: Set<PlantSign>,
    val check: String,
    val steps: List<String>,
    val sources: List<ProblemSource>,
    /** Soil feel that fits, and feel that rules it out. */
    val soilFits: Set<SoilFeel> = emptySet(),
    val soilRulesOut: Set<SoilFeel> = emptySet(),
)

data class PossibleProblem(val problem: PlantProblem, val matched: List<PlantSign>, val soilFits: Boolean, val score: Int)

/** Offline symptom guide. It lists possibilities to check and never states a diagnosis. */
object PlantProblemGuide {
    private const val STRONG = 3
    private const val SUPPORT = 1
    private const val SOIL = 2
    const val MAX_RESULTS = 5

    fun match(signs: Set<PlantSign>, soil: SoilFeel = SoilFeel.UNKNOWN): List<PossibleProblem> =
        PROBLEMS.mapNotNull { p ->
            val strong = p.strong.intersect(signs)
            if (strong.isEmpty() || soil in p.soilRulesOut) return@mapNotNull null
            val support = p.supporting.intersect(signs)
            val fits = soil in p.soilFits
            PossibleProblem(p, signs.filter { it in strong || it in support }, fits, strong.size * STRONG + support.size * SUPPORT + if (fits) SOIL else 0)
        }.sortedByDescending { it.score }.take(MAX_RESULTS)

    /** Drooping, yellowing and browning cannot be told apart without feeling the soil. */
    fun soilMatters(signs: Set<PlantSign>): Boolean = PROBLEMS.any { (it.soilFits.isNotEmpty() || it.soilRulesOut.isNotEmpty()) && it.strong.any(signs::contains) }

    private val UMN_INDOOR = ProblemSource("University of Minnesota Extension, Insects on indoor plants", "https://extension.umn.edu/garden-and-home/yard-and-garden/yard-and-garden-insects/insects-on-indoor-plants")
    private val PSU_HEALTH = ProblemSource("Penn State Extension, Diagnosing poor plant health", "https://extension.psu.edu/diagnosing-poor-plant-health")
    private val PSU_INDOOR = ProblemSource("Penn State Extension, Pest and disease problems of indoor plants", "https://extension.psu.edu/pest-and-disease-problems-of-indoor-plants")
    private val UGA_WATER = ProblemSource("University of Georgia CAES, Don't overwater your plants", "https://fieldreport.caes.uga.edu/news/even-in-a-heat-wave-dont-overwater-your-plants/")
    private val ILL_WATER = ProblemSource("University of Illinois Extension, Watering houseplants", "https://extension.illinois.edu/houseplants/watering")
    private val AZ_NUTRIENTS = ProblemSource("University of Arizona Cooperative Extension, Guide to symptoms of plant nutrient deficiencies", "https://www.extension.arizona.edu/publication/guide-symptoms-plant-nutrient-deficiencies")
    private val UD_NUTRIENTS = ProblemSource("University of Delaware Cooperative Extension, Identifying nutrient deficiencies in ornamental plants", "https://www.udel.edu/academics/colleges/canr/cooperative-extension/fact-sheets/identifying-nutrient-deficiencies-in-ornamental-plants/")
    private val WVU = ProblemSource("West Virginia University Extension, Managing garden diseases", "https://extension.wvu.edu/lawn-gardening-pests/plant-disease/managing-garden-diseases")
    private val CLEMSON = ProblemSource("Clemson Cooperative Extension HGIC, What's eating you?", "https://hgic.clemson.edu/whats-eating-you/")

    val PROBLEMS: List<PlantProblem> = listOf(
        PlantProblem(
            "underwatering", "Not enough water", CauseType.ENVIRONMENTAL, setOf(PlantSign.WILTING, PlantSign.BROWN_EDGES), setOf(PlantSign.AFTER_HEAT, PlantSign.STUNTED),
            "Push a finger about two inches into the soil. If it is dry there, the plant needs water. In a pot, dry soil also shrinks away from the edge.",
            listOf("Water slowly until the root zone is soaked, then let the extra drain away.", "Check the soil again before each watering instead of following a calendar.", "Mulch garden beds to hold moisture."),
            listOf(ILL_WATER, UGA_WATER, PSU_HEALTH), setOf(SoilFeel.DRY), setOf(SoilFeel.MOIST, SoilFeel.SOGGY),
        ),
        PlantProblem(
            "overwatering", "Too much water or root rot", CauseType.ENVIRONMENTAL, setOf(PlantSign.WILTING, PlantSign.MUSHY, PlantSign.OLD_YELLOW), setOf(PlantSign.STUNTED, PlantSign.DARK_FLIES),
            "Feel the soil two inches down. If it is wet and the plant still droops, look at a few roots. Healthy roots are pale and firm. Rotting roots are brown and soft.",
            listOf("Stop watering until the soil begins to dry.", "Empty saucers and make sure the pot or bed drains.", "Cut away mushy roots, and discard a plant that is badly rotted."),
            listOf(UGA_WATER, PSU_HEALTH, PSU_INDOOR), setOf(SoilFeel.SOGGY), setOf(SoilFeel.DRY),
        ),
        PlantProblem(
            "wilt_disease", "Wilt disease", CauseType.FUNGAL, setOf(PlantSign.WILTING), setOf(PlantSign.OLD_YELLOW),
            "Suspect this when the plant collapses or yellows even though the soil is neither dry nor soggy. A local extension office can test a sample.",
            listOf("Remove the sick plant so it can't spread.", "Plant something unrelated in that spot next year.", "Choose resistant varieties."),
            listOf(WVU), setOf(SoilFeel.MOIST), setOf(SoilFeel.DRY),
        ),
        PlantProblem(
            "scorch", "Leaf scorch from heat and wind", CauseType.ENVIRONMENTAL, setOf(PlantSign.AFTER_HEAT, PlantSign.BROWN_EDGES), setOf(PlantSign.WILTING),
            "Browning starts at the outer leaf edges after hot, dry or windy days.",
            listOf("Water well on hot, windy days.", "Mulch, and give temporary shade in extreme heat.", "Leave scorched leaves on until new growth appears."),
            listOf(ProblemSource("South Dakota State University Extension, Leaf scorch and sunscald in the garden", "https://extension.sdstate.edu/leaf-scorch-and-sunscald-garden")),
        ),
        PlantProblem(
            "cold", "Cold or frost damage", CauseType.ENVIRONMENTAL, setOf(PlantSign.AFTER_COLD, PlantSign.BLACKENED), setOf(PlantSign.WILTING, PlantSign.SPOTS),
            "Think back to the last cold night. Leaves turn dark, limp or soaked-looking, or get white to tan spots.",
            listOf("Protect tender plants when frost is forecast.", "Give it time. Healthy plants usually outgrow leaf damage."),
            listOf(PSU_HEALTH, ProblemSource("University of Maryland Extension, Whitened leaves on vegetables", "https://extension.umd.edu/resource/whitened-leaves-vegetables")),
        ),
        PlantProblem(
            "nitrogen", "Low nitrogen", CauseType.NUTRIENT, setOf(PlantSign.OLD_YELLOW), setOf(PlantSign.STUNTED),
            "The lowest, oldest leaves yellow first, and the rest of the plant is often pale green. Rule out soggy soil before you feed it.",
            listOf("Get a soil test if you can. Many shortages look alike.", "Feed with a nitrogen fertilizer or manure at the label rate.", "Don't overfeed. Too much fertilizer burns leaves and attracts aphids."),
            listOf(AZ_NUTRIENTS, UD_NUTRIENTS),
        ),
        PlantProblem(
            "iron", "Low iron, often from alkaline soil", CauseType.NUTRIENT, setOf(PlantSign.NEW_YELLOW), setOf(PlantSign.STUNTED),
            "The youngest leaves turn yellow while their veins stay green.",
            listOf("Test the soil pH. Alkaline soil locks up iron.", "Use a fertilizer labeled iron chelate."),
            listOf(AZ_NUTRIENTS, UD_NUTRIENTS),
        ),
        PlantProblem(
            "phosphorus", "Low phosphorus", CauseType.NUTRIENT, setOf(PlantSign.PURPLE), setOf(PlantSign.STUNTED, PlantSign.BROWN_EDGES),
            "Older leaves turn dark green or reddish purple, sometimes with burnt tips. Some plants are naturally purple.",
            listOf("Test the soil first, because pH strongly affects this.", "If it is low, use a phosphate or bone meal fertilizer at the label rate."),
            listOf(AZ_NUTRIENTS),
        ),
        PlantProblem(
            "potassium", "Low potassium", CauseType.NUTRIENT, setOf(PlantSign.BROWN_EDGES), setOf(PlantSign.OLD_YELLOW),
            "Older leaves look scorched from the edges inward, with yellow between the veins.",
            listOf("Test the soil first.", "If it is low, use a potash fertilizer at the label rate."),
            listOf(AZ_NUTRIENTS),
        ),
        PlantProblem(
            "aphids", "Aphids", CauseType.PEST, setOf(PlantSign.SMALL_SOFT_BUGS, PlantSign.STICKY), setOf(PlantSign.CURLED, PlantSign.STUNTED, PlantSign.OLD_YELLOW),
            "Look at soft new growth, below flower buds and under curled leaves for clusters of tiny soft bugs. Ants on the stems are another clue.",
            listOf("Knock them off with a strong spray of water.", "Pinch or prune off the worst leaves.", "If they return, use insecticidal soap. Avoid spraying in heat or when the plant is dry.", "Leave lady beetles and lacewings alone. They eat aphids."),
            listOf(ProblemSource("University of California IPM, Aphids", "https://ipm.ucanr.edu/QT/aphidscard.html"), UMN_INDOOR),
        ),
        PlantProblem(
            "spider_mites", "Spider mites", CauseType.PEST, setOf(PlantSign.WEBBING, PlantSign.PALE_DOTS), setOf(PlantSign.OLD_YELLOW, PlantSign.AFTER_HEAT),
            "Tap a leaf over white paper and watch for tiny moving specks. They like dry, warm conditions.",
            listOf("Rinse the plant, especially under the leaves.", "Use insecticidal soap if they come back.", "Wash your hands and tools before touching other plants."),
            listOf(UMN_INDOOR),
        ),
        PlantProblem(
            "whiteflies", "Whiteflies", CauseType.PEST, setOf(PlantSign.WHITE_FLIES), setOf(PlantSign.STICKY, PlantSign.OLD_YELLOW),
            "Brush the plant. Tiny white insects flutter up and settle again.",
            listOf("Rinse the undersides of the leaves.", "Hang yellow sticky cards to catch adults.", "Use insecticidal soap or neem oil if needed."),
            listOf(UMN_INDOOR),
        ),
        PlantProblem(
            "mealybugs", "Mealybugs", CauseType.PEST, setOf(PlantSign.COTTON), setOf(PlantSign.STICKY, PlantSign.WILTING, PlantSign.OLD_YELLOW),
            "Look for white, waxy tufts where leaves join stems and along the veins underneath.",
            listOf("Dab them with a cotton swab dipped in rubbing alcohol.", "Rinse the plant and check it again every few days."),
            listOf(UMN_INDOOR),
        ),
        PlantProblem(
            "scale", "Scale insects", CauseType.PEST, setOf(PlantSign.BUMPS), setOf(PlantSign.STICKY, PlantSign.OLD_YELLOW, PlantSign.STUNTED),
            "Scrape a bump with a fingernail. Scale comes off, but a natural part of the bark doesn't.",
            listOf("Scrape off small numbers with a nail file.", "Rinse the plant, then use insecticidal soap or horticultural oil."),
            listOf(UMN_INDOOR),
        ),
        PlantProblem(
            "thrips", "Thrips", CauseType.PEST, setOf(PlantSign.SILVER), setOf(PlantSign.CURLED),
            "Look for silvery streaks with tiny shiny dark drops, and slender insects that run when disturbed.",
            listOf("Rinse the plant.", "Use insecticidal soap or neem oil.", "Yellow or blue sticky cards catch flying adults."),
            listOf(UMN_INDOOR),
        ),
        PlantProblem(
            "fungus_gnats", "Fungus gnats", CauseType.PEST, setOf(PlantSign.DARK_FLIES), emptySet(),
            "Small dark flies hover near damp potting soil. They rarely harm the plant, but they show that the soil stays too wet.",
            listOf("Let the soil dry between waterings.", "Use sticky cards to watch the numbers.", "For heavy cases, use a soil product with Bti."),
            listOf(UMN_INDOOR),
        ),
        PlantProblem(
            "leafminers", "Leafminers", CauseType.PEST, setOf(PlantSign.TRAILS), emptySet(),
            "Pale winding tunnels or patches run inside the leaf and turn brown later.",
            listOf("Pick off damaged leaves while there are only a few.", "Pull nearby weeds.", "Cover new seedlings with fine netting if you had none last year."),
            listOf(ProblemSource("University of Minnesota Extension, Leafminers", "https://extension.umn.edu/garden-and-home/yard-and-garden/yard-and-garden-insects/leafminers")),
        ),
        PlantProblem(
            "slugs", "Slugs or snails", CauseType.PEST, setOf(PlantSign.SLIME, PlantSign.HOLES), emptySet(),
            "Look for silvery slime, or go out at night with a flashlight. By day they hide under boards, pots and mulch.",
            listOf("Remove hiding places near the plant.", "Water in the morning, at the base.", "Handpick them into soapy water, or trap them under a damp board.", "Iron phosphate bait is an option if that fails."),
            listOf(ProblemSource("Penn State Extension, What is causing those holes in your plants?", "https://extension.psu.edu/what-is-causing-those-holes-in-your-plants"), CLEMSON),
        ),
        PlantProblem(
            "caterpillars", "Caterpillars", CauseType.PEST, setOf(PlantSign.CATERPILLARS, PlantSign.HOLES), setOf(PlantSign.LACY),
            "Look for droppings on and under the leaves, then check for caterpillars nearby. Don't touch hairy ones.",
            listOf("Put up with light damage. Many become butterflies and moths.", "Move or pick them off with gloves.", "For heavy feeding, a Bt product affects caterpillars that eat the leaf."),
            listOf(CLEMSON),
        ),
        PlantProblem(
            "beetles", "Leaf-eating beetles", CauseType.PEST, setOf(PlantSign.LACY, PlantSign.HOLES), emptySet(),
            "Leaves look like lace, with only the veins left. Look for beetles feeding in daylight.",
            listOf("Work out which beetle it is before you treat.", "Ask your local extension office about control for that beetle."),
            listOf(CLEMSON),
        ),
        PlantProblem(
            "powdery_mildew", "Powdery mildew", CauseType.FUNGAL, setOf(PlantSign.WHITE_POWDER), setOf(PlantSign.CURLED),
            "A gray-white dusting covers the leaves or stems.",
            listOf("Remove the worst leaves.", "Space plants so air can move.", "Water in the morning and keep the leaves dry."),
            listOf(PSU_INDOOR, WVU),
        ),
        PlantProblem(
            "rust", "Rust", CauseType.FUNGAL, setOf(PlantSign.ORANGE_POWDER), setOf(PlantSign.SPOTS, PlantSign.OLD_YELLOW),
            "Rub the underside of a leaf. Rust leaves yellow, orange or red powder on your finger.",
            listOf("Pick off infected leaves, but no more than a third at once.", "Water the soil, not the leaves.", "Clear away dead leaves and stems at the end of the season."),
            listOf(ProblemSource("University of Minnesota Extension, Rust in the flower garden", "https://extension.umn.edu/node/12931")),
        ),
        PlantProblem(
            "leaf_spot", "Leaf spot or blight", CauseType.FUNGAL, setOf(PlantSign.SPOTS), setOf(PlantSign.OLD_YELLOW, PlantSign.HOLES),
            "Look for spots with a yellow halo, target-like rings or a soaked look. The centers can fall out and leave holes.",
            listOf("Remove spotted leaves.", "Water the soil, not the leaves, and give the plant room.", "Next year, grow vegetables from that family in a different spot."),
            listOf(PSU_INDOOR, WVU),
        ),
        PlantProblem(
            "blossom_end_rot", "Blossom end rot", CauseType.ENVIRONMENTAL, setOf(PlantSign.FRUIT_BOTTOM), emptySet(),
            "A dark, leathery patch forms on the bottom of tomatoes, peppers, squash or melons, often on the first fruit. It comes from too little calcium reaching the fruit, usually because of uneven watering.",
            listOf("Water evenly and mulch.", "Don't dig close to the roots or overfeed with nitrogen.", "Test the soil before adding calcium."),
            listOf(ProblemSource("University of Wisconsin Extension, Blossom end rot", "https://hort.extension.wisc.edu/articles/blossom-end-rot/")),
        ),
    )
}
