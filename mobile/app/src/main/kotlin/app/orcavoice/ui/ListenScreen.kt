package app.orcavoice.ui

import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import app.orcavoice.R
import app.orcavoice.pairing.StreamAddress

@Composable
fun ListenScreen(
    status: ListenStatus,
    computerHost: String?,
    onListen: () -> Unit,
    onStop: () -> Unit,
    onSaveAddress: (String) -> Unit,
) {
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            Modifier.safeDrawingPadding().verticalScroll(rememberScrollState()).padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(stringResource(R.string.app_name), style = MaterialTheme.typography.headlineLarge)
                Text(
                    stringResource(R.string.tagline),
                    style = MaterialTheme.typography.bodyLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            StatusCard(status)
            if (status != ListenStatus.NeedsAddress) ListenButton(status, onListen, onStop)
            ComputerSection(computerHost, onSaveAddress)
        }
    }
}

@Composable
private fun StatusCard(status: ListenStatus) {
    val (title, detail) = when (status) {
        ListenStatus.NeedsAddress -> R.string.status_needs_address_title to R.string.status_needs_address_detail
        ListenStatus.Stopped -> R.string.status_stopped_title to R.string.status_stopped_detail
        ListenStatus.Connecting -> R.string.status_connecting_title to R.string.status_connecting_detail
        ListenStatus.NoComputer -> R.string.status_no_computer_title to R.string.status_no_computer_detail
        ListenStatus.Paused -> R.string.status_paused_title to R.string.status_paused_detail
        ListenStatus.Ready -> R.string.status_ready_title to R.string.status_ready_detail
        ListenStatus.Speaking -> R.string.status_speaking_title to R.string.status_speaking_detail
    }
    Card(Modifier.fillMaxWidth()) {
        Row(
            Modifier.padding(20.dp),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.size(20.dp).background(statusColor(status), CircleShape))
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(stringResource(title), style = MaterialTheme.typography.titleLarge)
                Text(stringResource(detail), style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

@Composable
private fun statusColor(status: ListenStatus): Color = when (status) {
    ListenStatus.Ready -> MaterialTheme.colorScheme.primary
    ListenStatus.Speaking -> MaterialTheme.colorScheme.tertiary
    ListenStatus.NoComputer -> MaterialTheme.colorScheme.error
    else -> MaterialTheme.colorScheme.outline
}

/** Um botão só, que diz o que o toque vai fazer. */
@Composable
private fun ListenButton(status: ListenStatus, onListen: () -> Unit, onStop: () -> Unit) {
    val size = Modifier.fillMaxWidth().height(64.dp)
    if (status == ListenStatus.Stopped) {
        Button(onListen, size) { Text(stringResource(R.string.listen), style = MaterialTheme.typography.titleMedium) }
    } else {
        Button(
            onStop, size,
            colors = ButtonDefaults.buttonColors(
                containerColor = MaterialTheme.colorScheme.secondaryContainer,
                contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
            ),
        ) { Text(stringResource(R.string.stop), style = MaterialTheme.typography.titleMedium) }
    }
}

@Composable
private fun ComputerSection(computerHost: String?, onSaveAddress: (String) -> Unit) {
    var editing by rememberSaveable { mutableStateOf(false) }
    var text by rememberSaveable { mutableStateOf("") }
    val context = LocalContext.current

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(stringResource(R.string.computer_section), style = MaterialTheme.typography.titleMedium)
        if (computerHost != null && !editing) {
            Text(stringResource(R.string.computer_paired, computerHost), style = MaterialTheme.typography.bodyLarge)
            TextButton({ text = ""; editing = true }) { Text(stringResource(R.string.change_address)) }
            return@Column
        }
        var scanProblem by rememberSaveable { mutableStateOf<Int?>(null) }
        Text(stringResource(R.string.scan_help), style = MaterialTheme.typography.bodyMedium)
        Button(
            onClick = {
                scanQrCode(
                    context,
                    onText = { scanned ->
                        if (StreamAddress.parse(scanned) == null) {
                            scanProblem = R.string.scan_not_recognized
                        } else {
                            scanProblem = null
                            onSaveAddress(scanned)
                            editing = false
                        }
                    },
                    onFailure = { scanProblem = R.string.scan_failed },
                )
            },
            modifier = Modifier.fillMaxWidth().height(64.dp),
        ) { Text(stringResource(R.string.scan_qr), style = MaterialTheme.typography.titleMedium) }
        scanProblem?.let {
            Text(stringResource(it), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
        }

        val invalid = text.isNotBlank() && StreamAddress.parse(text) == null
        Text(
            stringResource(R.string.address_help),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        OutlinedTextField(
            value = text,
            onValueChange = { text = it },
            modifier = Modifier.fillMaxWidth(),
            label = { Text(stringResource(R.string.address_label)) },
            isError = invalid,
            supportingText = if (invalid) ({ Text(stringResource(R.string.address_invalid)) }) else null,
            singleLine = true,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            OutlinedButton({ text = clipboardText(context) }) { Text(stringResource(R.string.paste_address)) }
            OutlinedButton(
                onClick = { onSaveAddress(text); editing = false },
                enabled = StreamAddress.parse(text) != null,
            ) { Text(stringResource(R.string.save_address)) }
        }
    }
}

/** Abre o leitor de QR code do Google Play Services; não pede permissão de câmera ao app. */
private fun scanQrCode(context: Context, onText: (String) -> Unit, onFailure: () -> Unit) {
    val options = GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build()
    GmsBarcodeScanning.getClient(context, options).startScan()
        .addOnSuccessListener { barcode -> barcode.rawValue?.let(onText) }
        .addOnFailureListener { onFailure() }
}

private fun clipboardText(context: Context): String =
    context.getSystemService(ClipboardManager::class.java)
        .primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(context)?.toString().orEmpty()
