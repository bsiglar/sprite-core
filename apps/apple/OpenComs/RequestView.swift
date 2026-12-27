import OpenComsKit
import SwiftUI

/// In the agent's chat: who asks, for whom, and what. A long one is cut short, with all of it a tap away.
struct RequestCard: View {
    let request: Approval
    let companion: Companion
    @State private var reading = false

    var body: some View {
        let whole = request.fitsOnCard
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("\(request.agentName) needs your OK").foregroundStyle(Color.warn)
                Spacer()
                TimeLeft(request: request)
            }
            .font(.subheadline)
            Text(request.title).font(.title3.weight(.semibold))
            if let recipients = request.recipients { Text("To: \(recipients)").font(.subheadline).lineLimit(whole ? nil : 2) }
            if request.text?.contains(request.summary) == false {
                Text(request.summary).font(.subheadline).foregroundStyle(Color.muted).lineLimit(whole ? nil : 2)
            }
            Text(request.text ?? request.summary).lineLimit(whole ? nil : 3)
            if !whole { Button("Read all") { reading = true }.font(.subheadline.weight(.semibold)).foregroundStyle(Color.brand).frame(minHeight: 40) }
            Answers(request: request, companion: companion)
        }
        .foregroundStyle(Color.ink)
        .padding(16)
        .background(Color.card, in: .rect(cornerRadius: 20))
        .overlay { RoundedRectangle(cornerRadius: 20).stroke(Color.warn.opacity(0.5)) }
        .sheet(isPresented: $reading) { RequestPage(request: request, companion: companion) }
    }
}

/// Shown elsewhere, so a request isn't missed.
struct RequestBanner: View {
    let requests: [Approval]
    let companion: Companion
    @State private var reading: Approval?

    var body: some View {
        ZStack {
            if let first = requests.first {
                Button { reading = first } label: {
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("\(first.agentName) needs your OK").foregroundStyle(Color.warn)
                            Text(requests.count > 1 ? "\(first.title), and \(requests.count - 1) more" : first.title)
                                .foregroundStyle(Color.ink).lineLimit(1)
                        }
                        Spacer(minLength: 0)
                        Text("Read").fontWeight(.semibold).foregroundStyle(Color.brand)
                    }
                    .font(.subheadline)
                    .padding(.horizontal, 16).padding(.vertical, 12)
                    .background(Color.card, in: .rect(cornerRadius: 16))
                }
                .buttonStyle(.plain)
                .padding(.horizontal, 16).padding(.vertical, 8)
                .background(Color.bg)
            }
        }
        .sheet(item: $reading) { RequestPage(request: $0, companion: companion) }
    }
}

/// Everything that will be sent, with the answers always in reach.
private struct RequestPage: View {
    let request: Approval
    let companion: Companion
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text(request.title).font(.title2.weight(.semibold))
                    if let recipients = request.recipients { Text("To: \(recipients)") }
                    if request.text?.contains(request.summary) == false { Text(request.summary).foregroundStyle(Color.muted) }
                    Text(request.text ?? request.summary).textSelection(.enabled)
                        .padding(16).frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.card, in: .rect(cornerRadius: 20))
                }
                .padding(20)
            }
            .safeAreaInset(edge: .bottom) {
                VStack(spacing: 10) {
                    if request.canAllow {
                        TimeLeft(request: request)
                    } else {
                        Text("Can't show all of it").font(.subheadline).foregroundStyle(Color.muted)
                    }
                    Answers(request: request, companion: companion)
                }
                .padding(20)
                .background(Color.bg)
            }
            .foregroundStyle(Color.ink)
            .background(Color.bg)
            .navigationTitle("\(request.agentName) needs your OK")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { Button("Close") { dismiss() } }
        }
        .preferredColorScheme(.dark)
        // Answered, here or on the computer, changed or out of time.
        .onChange(of: companion.requests.contains(request)) { _, open in if !open { dismiss() } }
    }
}

private struct Answers: View {
    let request: Approval
    let companion: Companion

    var body: some View {
        HStack(spacing: 12) {
            Button("Deny") { companion.decide(request, allow: false) }.buttonStyle(BigButton(fill: .hairline, words: .ink))
            if request.canAllow { Button("Allow") { companion.decide(request, allow: true) }.buttonStyle(BigButton(fill: .good)) }
        }
        .disabled(companion.deciding.contains(request.id))
    }
}

private struct TimeLeft: View {
    let request: Approval

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { _ in
            Text(request.timeLeft()).font(.subheadline.monospacedDigit()).foregroundStyle(Color.muted)
        }
    }
}
