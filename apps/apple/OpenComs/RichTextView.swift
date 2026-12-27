import OpenComsKit
import SwiftUI

/// An answer with its headings, lists and code. It never loads a picture from the web by itself.
struct RichTextView: View {
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(Array(RichBlock.parse(text).enumerated()), id: \.offset) { _, block in view(block) }
        }
        .textSelection(.enabled)
    }

    @ViewBuilder private func view(_ block: RichBlock) -> some View {
        switch block {
        case .text(let words): Text(inline(words))
        case .heading(let words, let level): Text(inline(words)).font(level == 1 ? .title2.bold() : level == 2 ? .title3.bold() : .headline)
        case .bullet(let words, let mark, let depth):
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(mark).foregroundStyle(Color.muted)
                Text(inline(words))
            }
            .padding(.leading, CGFloat(depth) * 18)
        case .quote(let words):
            Text(inline(words)).foregroundStyle(Color.muted).padding(.leading, 12)
                .overlay(alignment: .leading) { Rectangle().fill(Color.hairline).frame(width: 3) }
        case .code(let words):
            ScrollView(.horizontal, showsIndicators: false) {
                Text(words).font(.callout.monospaced()).padding(12)
            }
            .background(Color.card, in: .rect(cornerRadius: 12))
        case .line: Divider().overlay(Color.hairline)
        }
    }

    private func inline(_ words: String) -> AttributedString {
        let how = AttributedString.MarkdownParsingOptions(
            interpretedSyntax: .inlineOnlyPreservingWhitespace, failurePolicy: .returnPartiallyParsedIfPossible)
        return (try? AttributedString(markdown: words, options: how)) ?? AttributedString(words)
    }
}
