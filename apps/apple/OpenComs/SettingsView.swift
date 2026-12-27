import OpenComsKit
import SwiftUI

struct SettingsView: View {
    let companion: Companion
    @Environment(\.dismiss) private var dismiss
    @State private var unlinking = false
    @State private var deleting = false

    var body: some View {
        NavigationStack {
            List {
                Section("Computer") {
                    LabeledContent("Connection") { Text(state.0).foregroundStyle(state.1) }
                    Button("Unlink computer", role: .destructive) { unlinking = true }
                        .confirmationDialog("Unlink this computer?", isPresented: $unlinking, titleVisibility: .visible) {
                            Button("Unlink", role: .destructive) {
                                dismiss()
                                Task { await companion.unpair() }
                            }
                        }
                }
                Section {
                    Button("Delete all chats", role: .destructive) { deleting = true }
                        .confirmationDialog("Delete all chats on this device?", isPresented: $deleting, titleVisibility: .visible) {
                            Button("Delete", role: .destructive) { companion.deleteChats() }
                        }
                } footer: {
                    Text("Version \(version)")
                }
            }
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { Button("Done") { dismiss() } }
        }
        .preferredColorScheme(.dark)
    }

    private var state: (String, Color) {
        switch companion.link {
        case .online: ("Connected", .good)
        case .connecting: ("Connecting", .muted)
        case .offline, .unpaired: ("Not connected", .warn)
        }
    }

    private var version: String {
        let info = Bundle.main.infoDictionary
        return "\(info?["CFBundleShortVersionString"] ?? "?") (\(info?["CFBundleVersion"] ?? "?"))"
    }
}
