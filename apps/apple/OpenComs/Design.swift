import SwiftUI

/// The same colours as the Android app (Design.kt).
extension Color {
    static let bg = Color(hex: 0x0E1116)
    static let card = Color(hex: 0x181D25)
    static let hairline = Color(hex: 0x262D38)
    static let ink = Color(hex: 0xF3F5F8)
    static let muted = Color(hex: 0x9DA7B6)
    static let good = Color(hex: 0x68D391)
    static let warn = Color(hex: 0xF6AD55)
    static let bad = Color(hex: 0xFC8181)
    static let brand = Color(hex: 0x7DD3FC)

    private init(hex: UInt32) {
        self.init(
            red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }
}

/// The one thing to do on a screen.
struct BigButton: ButtonStyle {
    var fill = Color.brand
    var words = Color.bg
    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .frame(maxWidth: .infinity, minHeight: 50)
            .foregroundStyle(words)
            .background(fill, in: .rect(cornerRadius: 16))
            .opacity(!enabled ? 0.4 : configuration.isPressed ? 0.7 : 1)
    }
}

/// Initials, not a logo: most companies haven't said yes to theirs in an Apple app (characters/logos).
struct Badge: View {
    let name: String

    var body: some View {
        Text(name.split(separator: " ").prefix(2).map { String($0.prefix(1)) }.joined().uppercased())
            .font(.headline)
            .foregroundStyle(Color.ink)
            .frame(width: 42, height: 42)
            .background(Color.muted.opacity(0.25), in: .circle)
            .accessibilityHidden(true)
    }
}
