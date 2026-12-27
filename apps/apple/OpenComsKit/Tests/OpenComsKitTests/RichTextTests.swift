import XCTest
@testable import OpenComsKit

final class RichTextTests: XCTestCase {
    func testCutsAnAnswerIntoBlocks() {
        let answer = """
            Two **slots** are free.
            Pick one:

            ## Friday
            - 3:00
              - with Dr. Lee
            2. 4:30
            > It rains
            > all day
            ***
            ```swift
            let a = 1

            - not a list
            ```
            | Day | Free |
            |:---|---:|
            | Friday | 2 |
            | Mon | 11 |
            """
        XCTAssertEqual(RichBlock.parse(answer), [
            .text("Two **slots** are free.\nPick one:"), .heading("Friday", level: 2),
            .bullet("3:00", mark: "•", depth: 0), .bullet("with Dr. Lee", mark: "•", depth: 1),
            .bullet("4:30", mark: "2.", depth: 0), .quote("It rains\nall day"), .line,
            .code("let a = 1\n\n- not a list"), .code("Day     Free\nFriday  2\nMon     11"),
        ])
    }

    func testOddTextLosesNothing() {
        XCTAssertEqual(RichBlock.parse(""), [])
        XCTAssertEqual(RichBlock.parse("#hashtag\n-5 degrees\n*bold* start"), [.text("#hashtag\n-5 degrees\n*bold* start")])
        XCTAssertEqual(RichBlock.parse("```\nopen"), [.code("open")])
        XCTAssertEqual(RichBlock.parse("|\n||"), [.code("")])
    }

    func testOpensOnlyWebAndMailAddresses() {
        XCTAssertTrue(RichBlock.opens(URL(string: "HTTPS://a.example")!))
        for bad in ["javascript:alert(1)", "file:///etc/passwd", "opencoms://pair?r=a", "tel:1", "/path"] {
            XCTAssertFalse(RichBlock.opens(URL(string: bad)!), bad)
        }
    }
}
