package com.genesisentertainment.plantrecon.ui.screens

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.platform.PhotoStore
import com.genesisentertainment.plantrecon.ui.PrimaryButton
import com.genesisentertainment.plantrecon.ui.QuietButton
import com.genesisentertainment.plantrecon.ui.RoundButton
import com.genesisentertainment.plantrecon.ui.icon
import com.genesisentertainment.plantrecon.ui.theme.Brand
import kotlinx.coroutines.launch

/** Android's question comes up by itself once per app start. After a refusal, coming back from a result must not ask again. */
private var askedForCamera = false

/** Asks for the camera the first time it is needed. Without it, photos from the gallery still work. */
@Composable
internal fun LiveCamera(
    onPhoto: suspend (Bitmap) -> Unit,
    onGallery: () -> Unit,
    enabled: Boolean,
    hint: String,
    message: String?,
    top: @Composable RowScope.() -> Unit,
) {
    val context = LocalContext.current
    var granted by remember { mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted = it }
    LaunchedEffect(Unit) {
        if (!granted && !askedForCamera) { askedForCamera = true; ask.launch(Manifest.permission.CAMERA) }
    }
    // The permission can also be changed in the phone's settings while the app is in the background.
    LifecycleResumeEffect(Unit) {
        granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        onPauseOrDispose {}
    }
    LightStatusIcons()
    if (granted) Viewfinder(onPhoto, onGallery, enabled, hint, message, top) else CameraOff(onAllow = {
        // After a second refusal Android stops showing the prompt, so open the app's settings page instead.
        val activity = context as? Activity
        if (activity == null || ActivityCompat.shouldShowRequestPermissionRationale(activity, Manifest.permission.CAMERA)) ask.launch(Manifest.permission.CAMERA)
        else runCatching { context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))) }
    }, onGallery = onGallery, message = message, top = top)
}

/** White status-bar icons while the camera fills the screen. */
@Composable
private fun LightStatusIcons() {
    val view = LocalView.current
    val dark = MaterialTheme.colorScheme.background.luminance() < 0.5f
    DisposableEffect(view, dark) {
        val controller = (view.context as? Activity)?.window?.let { WindowCompat.getInsetsController(it, view) }
        controller?.isAppearanceLightStatusBars = false
        onDispose { controller?.isAppearanceLightStatusBars = !dark }
    }
}

@Composable
private fun TopRow(top: @Composable RowScope.() -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(Brush.verticalGradient(listOf(Color(0xD9061A10), Color.Transparent))).statusBarsPadding().padding(start = 14.dp, end = 6.dp, top = 8.dp, bottom = 26.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp), content = top,
    )
}

@Composable
private fun CameraOff(onAllow: () -> Unit, onGallery: () -> Unit, message: String?, top: @Composable RowScope.() -> Unit) {
    Box(Modifier.fillMaxSize().background(Brand.camera)) {
        Image(painterResource(R.drawable.photo_hero), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize(), alpha = 0.55f)
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(start = 24.dp, end = 24.dp, top = 96.dp, bottom = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.Bottom),
        ) {
            Text("Point your camera at a plant", style = MaterialTheme.typography.headlineMedium, color = Color.White, modifier = Modifier.semantics { heading() })
            Text("Allow the camera to identify plants on the spot. Photos stay on this phone.", style = MaterialTheme.typography.bodyLarge, color = Color.White)
            message?.let { CameraNote(it) }
            PrimaryButton("Allow camera", onAllow, Modifier.fillMaxWidth(), icon(R.drawable.ic_camera))
            QuietButton("Choose from gallery", onGallery, Modifier.fillMaxWidth(), icon(R.drawable.ic_photo))
        }
        TopRow(top)
    }
}

@Composable
private fun CameraNote(text: String) {
    Text(
        text, style = MaterialTheme.typography.labelMedium, color = Color.White, textAlign = TextAlign.Center,
        modifier = Modifier.clip(CircleShape).background(Color(0xB3061A10)).padding(horizontal = 16.dp, vertical = 9.dp).semantics { liveRegion = LiveRegionMode.Polite },
    )
}

@Composable
private fun Viewfinder(onPhoto: suspend (Bitmap) -> Unit, onGallery: () -> Unit, enabled: Boolean, hint: String, message: String?, top: @Composable RowScope.() -> Unit) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var error by remember { mutableStateOf<String?>(null) }
    var capturing by remember { mutableStateOf(false) }
    val capture = remember { ImageCapture.Builder().setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY).build() }
    val previewView = remember { PreviewView(context) }

    DisposableEffect(lifecycleOwner) {
        val future = ProcessCameraProvider.getInstance(context)
        var active = true
        future.addListener({
            if (!active) return@addListener
            try {
                val provider = future.get()
                val preview = Preview.Builder().build().also { it.setSurfaceProvider(previewView.surfaceProvider) }
                provider.unbindAll()
                provider.bindToLifecycle(lifecycleOwner, CameraSelector.DEFAULT_BACK_CAMERA, preview, capture)
            } catch (_: Exception) {
                if (active) error = "Camera unavailable on this device."
            }
        }, ContextCompat.getMainExecutor(context))
        onDispose {
            active = false
            if (future.isDone) runCatching { future.get().unbindAll() }
        }
    }

    fun shoot() {
            if (capturing) return
            capturing = true
            try {
                capture.takePicture(
                    ContextCompat.getMainExecutor(context),
                    object : ImageCapture.OnImageCapturedCallback() {
                        override fun onCaptureSuccess(image: ImageProxy) {
                            val rotation = image.imageInfo.rotationDegrees
                            val bitmap = try {
                                image.toBitmap()
                            } catch (_: Exception) {
                                null
                            } finally {
                                image.close()
                            }
                            if (bitmap == null) {
                                capturing = false
                                error = "The camera photo could not be decoded. Please try again."
                                return
                            }
                            scope.launch {
                                var orientedForCleanup: Bitmap? = null
                                try {
                                    val oriented = PhotoStore.rotate(bitmap, rotation)
                                    orientedForCleanup = oriented
                                    onPhoto(oriented)
                                } catch (e: kotlinx.coroutines.CancellationException) {
                                    throw e
                                } catch (_: Exception) {
                                    error = "The photo could not be saved. Please try again."
                                } finally {
                                    if (orientedForCleanup != null && orientedForCleanup !== bitmap) orientedForCleanup.recycle()
                                    bitmap.recycle()
                                    capturing = false
                                }
                            }
                        }

                        override fun onError(exception: ImageCaptureException) {
                            capturing = false
                            error = "Capture failed. Please try again."
                        }
                    },
                )
            } catch (_: Exception) {
                capturing = false
                error = "Camera unavailable. Please try again."
            }
    }

    Box(Modifier.fillMaxSize().background(Brand.camera)) {
        AndroidView(factory = { previewView }, modifier = Modifier.fillMaxSize())
        Corners(Modifier.fillMaxSize().statusBarsPadding().padding(start = 34.dp, end = 34.dp, top = 92.dp, bottom = 196.dp))
        TopRow(top)
        Column(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().background(Brush.verticalGradient(listOf(Color.Transparent, Color(0xCC061A10)))).padding(top = 40.dp, bottom = 22.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            CameraNote(error ?: message ?: hint)
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                RoundButton(icon(R.drawable.ic_photo), "Choose from gallery", onGallery, Modifier.offset(x = (-98).dp), size = 58.dp, enabled = enabled && !capturing)
                Shutter(enabled = enabled && !capturing, onClick = ::shoot)
            }
        }
    }
}

/** Gold corner marks that show where the plant should sit. */
@Composable
private fun Corners(modifier: Modifier) {
    Canvas(modifier) {
        val arm = 34.dp.toPx(); val r = 16.dp.toPx(); val w = size.width; val h = size.height
        val path = Path()
        for ((x, y, sx, sy) in listOf(listOf(0f, 0f, 1f, 1f), listOf(w, 0f, -1f, 1f), listOf(0f, h, 1f, -1f), listOf(w, h, -1f, -1f))) {
            path.moveTo(x, y + sy * arm); path.lineTo(x, y + sy * r); path.quadraticTo(x, y, x + sx * r, y); path.lineTo(x + sx * arm, y)
        }
        drawPath(path, Color.Black.copy(alpha = 0.35f), style = Stroke(5.dp.toPx(), cap = StrokeCap.Round))
        drawPath(path, Color(0xFFF0D68A), style = Stroke(3.dp.toPx(), cap = StrokeCap.Round))
    }
}

/** Phone-style shutter: gold ring, dark gap, domed white centre. */
@Composable
private fun Shutter(enabled: Boolean, onClick: () -> Unit) {
    val press = remember { MutableInteractionSource() }
    val pressed by press.collectIsPressedAsState()
    val core by animateFloatAsState(if (pressed || !enabled) 0.86f else 1f, label = "shutter")
    Box(
        Modifier.size(86.dp).shadow(8.dp, CircleShape).background(Brand.goldRing, CircleShape).padding(5.dp).background(Color(0xFF0B2517), CircleShape).padding(4.dp)
            .clip(CircleShape).clickable(press, null, enabled = enabled, role = Role.Button, onClick = onClick).semantics { contentDescription = "Capture photo" },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            Modifier.fillMaxSize().graphicsLayer { scaleX = core; scaleY = core }.clip(CircleShape)
                .background(Brush.radialGradient(0f to Color.White, 0.62f to Color(0xFFF4F6F0), 1f to Color(0xFFCAD6C8))),
            contentAlignment = Alignment.Center,
        ) { Icon(icon(R.drawable.ic_leaf), contentDescription = null, tint = Color(0xFF1E6239), modifier = Modifier.size(26.dp)) }
    }
}
