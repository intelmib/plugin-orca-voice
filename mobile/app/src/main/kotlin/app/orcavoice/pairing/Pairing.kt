package app.orcavoice.pairing

import android.content.Context
import java.util.UUID

private const val PREFS = "pairing"
private const val KEY_ADDRESS = "address"
private const val KEY_CLIENT_ID = "clientId"

/** Guarda no aparelho o endereço do computador e a identidade deste celular perante o plugin. */
class Pairing(context: Context) {
    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    var addressText: String
        get() = prefs.getString(KEY_ADDRESS, "").orEmpty()
        set(value) = prefs.edit().putString(KEY_ADDRESS, value.trim()).apply()

    val address: StreamAddress?
        get() = StreamAddress.parse(addressText)

    val clientId: String
        get() = prefs.getString(KEY_CLIENT_ID, null)
            ?: UUID.randomUUID().toString().also { prefs.edit().putString(KEY_CLIENT_ID, it).apply() }
}
