import XCTest

@testable import OpenComsKit

final class ApprovalTests: XCTestCase {
    private func request(_ more: String) throws -> Approval {
        let json = #"{"id":"r1","seen":"s1","agentName":"Claude","title":"Run a command","summary":"ls","expiresAt":100000,"canAllow":true,"state":"open""# + more + "}"
        return try JSONDecoder().decode(Approval.self, from: Data(json.utf8))
    }

    func testOnlyAShortOneIsReadWholeOnTheCard() throws {
        XCTAssertTrue(try request("").fitsOnCard)
        XCTAssertFalse(try request(#","text":"\#(String(repeating: "a", count: 181))""#).fitsOnCard)
        XCTAssertFalse(try request(#","text":"1\n2\n3\n4\n5""#).fitsOnCard)
        XCTAssertFalse(try request(#","to":["Ana"],"toCount":3"#).fitsOnCard, "the card names one of three people")
    }

    func testRecipients() throws {
        XCTAssertNil(try request("").recipients)
        XCTAssertEqual(try request(#","to":["Ana","Ben"],"toCount":5"#).recipients, "Ana, Ben and 3 more")
    }

    func testTimeLeft() throws {
        XCTAssertEqual(try request("").timeLeft(at: 0), "2 min")
        XCTAssertEqual(try request("").timeLeft(at: 60_000), "40 s")
        XCTAssertEqual(try request("").timeLeft(at: 200_000), "0 s")
    }
}
