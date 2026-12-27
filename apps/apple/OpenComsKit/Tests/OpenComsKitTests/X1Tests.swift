import XCTest
@testable import OpenComsKit
#if canImport(CryptoKit)
import CryptoKit
#else
import Crypto
#endif

/// The same vectors as the Android app's X1Test.kt, made with packages/relay/src/crypto.ts, so that iPhone,
/// Android and bridge agree byte for byte.
final class X1Tests: XCTestCase {
    private let aPriv = "AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE"
    private let aPub = "pOCSkrZRwni5dyxWn1-puxPZBrRqtoyd-dwrRAn4ogk"
    private let bPriv = "AgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgI"
    private let bPub = "zo060cy2M-x7cMF4FKXHbs0CloUFDTRHRboFhw5YfVk"
    private let shared = "n4q2k1P7LwmkViBxaiNazGcf3zM0t7ySUK0G9TOuucE"

    private func envelope(from: String = "bridge", type: String = "agent.msg", _ body: [String: String]) -> Envelope {
        Envelope(id: "01JTEST", ts: 0, pair: "pr_test", from: from, type: type, body: body.mapValues { .string($0) })
    }

    private func bytes(_ k: SymmetricKey) -> Data { k.withUnsafeBytes { Data($0) } }

    func testPublicAndSharedKeysMatch() throws {
        XCTAssertEqual(try X1.publicKey(aPriv), aPub)
        XCTAssertEqual(X1.b64(bytes(try X1.deriveKey(myPriv: aPriv, peerPub: bPub, pair: "pr_test"))), shared)
        XCTAssertEqual(X1.b64(bytes(try X1.deriveKey(myPriv: bPriv, peerPub: aPub, pair: "pr_test"))), shared)
        let fresh = X1.generateKeyPair()
        XCTAssertEqual(try X1.publicKey(fresh.priv), fresh.pub)
    }

    /// The test vector of draft-irtf-cfrg-xchacha, section 2.2.1.
    func testHChaCha20MatchesTheStandard() {
        let nonce: [UInt8] = [0, 0, 0, 9, 0, 0, 0, 0x4a, 0, 0, 0, 0, 0x31, 0x41, 0x59, 0x27]
        let hex = X1.hchacha20(key: Array(0..<32), nonce: nonce).map { String(format: "%02x", $0) }.joined()
        XCTAssertEqual(hex, "82413b4227b27bfed30e42508a877d73a0f9e4d58a74a853c12ec41326d3ecdc")
    }

    func testEncryptsByteForByteLikeTheBridge() throws {
        let c = try X1.encrypt(
            Data(#"{"text":"hi"}"#.utf8), key: SymmetricKey(data: X1.unb64(shared)),
            nonce: X1.unb64("AAECAwQFBgcICQoLDA0ODxAREhMUFRYX"), aad: X1.aad(envelope([:])))
        XCTAssertEqual(X1.b64(c), "uyPHVCqjdRl49PAIrAPIdi3mAf2M2p3wJU0lGNs")
    }

    func testOpensWhatTheBridgeAndTheRelaySealed() throws {
        let key = SymmetricKey(data: try X1.unb64(shared))
        let fromBridge = envelope([
            "$enc": "x1", "n": "E07ZFewVEBENbumZ00dvMK6fP9EtdsIu",
            "c": "Z41WvJb0ywJNHYiZOoh1vj-gpVfkbQ8ShhfUIl0CY_6i7_WtVZrB",
        ])
        XCTAssertEqual(try X1.open(fromBridge, key: key, myPriv: nil).body["text"], .string("random nonce"))
        let fromRelay = envelope([
            "$enc": "x1s", "e": "k3OLfL3fBI23s9F4-jOflCryM-2OvDaOolZVJuadbzU", "n": "2MYCL3mCeTU3VpzV-7QYGcaDPshnyGfI",
            "c": "4oQ5YbOvHQlcqIg1gm9rFHwloqlt2WKXFHn5W3eB7imB",
        ])
        XCTAssertEqual(try X1.open(fromRelay, key: nil, myPriv: bPriv).body["text"], .string("sealed"))
    }

    func testRoundTripAndTampering() throws {
        let key = SymmetricKey(data: try X1.unb64(shared))
        let plain = envelope(["text": "hello"])
        let sealed = try X1.seal(plain, key: key)
        XCTAssertNil(sealed.body["text"])
        XCTAssertNotEqual(sealed.body["n"], try X1.seal(plain, key: key).body["n"])
        XCTAssertEqual(try X1.open(sealed, key: key, myPriv: nil), plain)
        for change in [\Envelope.type, \.id, \.pair, \.from] {
            var other = sealed
            other[keyPath: change] = "status"
            XCTAssertThrowsError(try X1.open(other, key: key, myPriv: nil))
        }
        XCTAssertThrowsError(try X1.open(sealed, key: SymmetricKey(size: .bits256), myPriv: nil))
        XCTAssertThrowsError(try X1.open(sealed, key: nil, myPriv: nil))
    }

    /// packages/protocol/fixtures/valid/encrypted-proof.json, made by packages/relay/src/crypto.ts.
    func testAChangedAgentConversationOrTimeIsNoticed() throws {
        let env = try Envelope.decode(Data(#"{"v":0,"ts":1734650000000,"pair":"pr_test","id":"01JFAAAAAAAAAAAAAAAAAAAAAH","from":"phone","type":"msg.user","agent":"openclaw:ginger","thread":"t_café","body":{"$enc":"x1","n":"FntS93Wb237Be59E1leSOZyJN736D-yL","c":"AlB8vWVjxPQ792eNq5dJ9KHpJK5SD2owmbM9VL4","h":"dCCVvQmDqkXqpuRBIdHd2vEPqC2TrDJ2GZ5SNFbEtiQ"}}"#.utf8))
        let key = SymmetricKey(data: try X1.unb64(shared))
        XCTAssertEqual(try X1.open(env, key: key, myPriv: nil).body["text"], .string("hi"))
        var plain = env
        plain.body = ["text": .string("hello")]
        for sealed in [env, try X1.seal(plain, key: key)] {
            XCTAssertNoThrow(try X1.open(sealed, key: key, myPriv: nil))
            var agent = sealed, thread = sealed, ts = sealed, proof = sealed
            agent.agent = "claude"
            thread.thread = nil
            ts.ts += 1
            proof.body["h"] = .bool(true)
            for changed in [agent, thread, ts] {
                XCTAssertThrowsError(try X1.open(changed, key: key, myPriv: nil)) {
                    XCTAssertEqual($0 as? X1Error, .changedHeader)
                }
            }
            XCTAssertThrowsError(try X1.open(proof, key: key, myPriv: nil))
        }
    }

    func testAMessageWithoutProofCountsOnlyUntilTheComputerProvesOne() throws {
        let key = SymmetricKey(data: try X1.unb64(shared))
        let new = try X1.seal(envelope(type: MessageType.msgAgent, ["text": "hello"]), key: key)
        var old = new // from before `h`: no line break at the end of the encrypted text either
        let nonce = Data(count: 24)
        let c = try X1.encrypt(Data(#"{"text":"hello"}"#.utf8), key: key, nonce: nonce, aad: X1.aad(new))
        old.body = ["$enc": .string("x1"), "n": .string(X1.b64(nonce)), "c": .string(X1.b64(c))]
        XCTAssertEqual(try X1.open(old, key: key, myPriv: nil).body["text"], .string("hello"))
        XCTAssertEqual([new, old].map(X1.proves), [true, false])
        XCTAssertFalse(X1.lacksProof(old, proven: false))
        XCTAssertTrue(X1.lacksProof(old, proven: true))
        XCTAssertFalse(X1.lacksProof(new, proven: true))
        var setup = old
        setup.type = MessageType.setupState
        XCTAssertFalse(X1.lacksProof(setup, proven: true))
        // Made by the relay itself, for an agent that writes through its address: no computer to prove anything.
        var mcp = old
        mcp.from = Sender.mcp
        mcp.body["$enc"] = .string("x1s")
        XCTAssertFalse(X1.lacksProof(mcp, proven: true))
    }

    /// packages/protocol/fixtures/valid/encrypted-proof-marked.json, made by packages/relay/src/crypto.ts.
    func testAProofThatWasTakenOffIsNoticedInTheFirstMessage() throws {
        let env = try Envelope.decode(Data(#"{"v":0,"ts":1734650000000,"pair":"pr_test","id":"01JFAAAAAAAAAAAAAAAAAAAAAJ","from":"phone","type":"msg.user","agent":"openclaw:ginger","thread":"t_café","body":{"$enc":"x1","n":"_WsAZGuVEt4PMKr-OKB8IOI3MGvDXijJ","c":"BCQ46arPFLpcUr7X_tJGyaZY-mbXb-o_N1MC7h6X","h":"ILJ2keGDmV0KyezuKT6CzUUbWtFLnAN047TLjoO0ffI"}}"#.utf8))
        let key = SymmetricKey(data: try X1.unb64(shared))
        XCTAssertEqual(try X1.open(env, key: key, myPriv: nil).body["text"], .string("hi"))
        for sealed in [env, try X1.seal(envelope(["text": "hello"]), key: key)] {
            var stripped = sealed
            stripped.body["h"] = nil
            XCTAssertThrowsError(try X1.open(stripped, key: key, myPriv: nil)) {
                XCTAssertEqual($0 as? X1Error, .removedProof)
            }
        }
    }

    func testBrokenBodiesThrowInsteadOfCrashing() {
        let key = SymmetricKey(size: .bits256)
        let nonce = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYX"
        for body in [
            ["$enc": "x1"], ["$enc": "x9"], ["$enc": "x1", "n": "AAAA", "c": "AAAA"], ["$enc": "x1", "n": nonce, "c": ""],
            ["$enc": "x1", "n": nonce, "c": "AAAA"], ["$enc": "x1", "n": nonce, "c": "not base64!"],
            ["$enc": "x1s", "e": "AAAA", "n": nonce, "c": "AAAA"],
        ] {
            XCTAssertThrowsError(try X1.open(envelope(body), key: key, myPriv: bPriv), "\(body)")
        }
    }

    func testPairProofMatchesTheSharedExample() throws {
        let env = try Envelope.decode(Shared.fixture("pair-accept"))
        let body = try env.body(as: PairAcceptBody.self)
        let proof = try X1.pairProof(
            secret: X1.b64(Data(0..<32)), pair: env.pair, bridgePub: aPub, devicePub: body.devicePub)
        XCTAssertEqual(proof, body.proof)
    }

    func testTheRelayCannotSpeakForTheComputer() {
        func accepts(_ from: String, _ type: String, _ enc: String?) -> Bool {
            X1.accepts(envelope(from: from, type: type, enc.map { ["$enc": $0] } ?? ["a": "b"]))
        }
        XCTAssertTrue(accepts("bridge", MessageType.setupState, "x1"))
        XCTAssertTrue(accepts("mcp", MessageType.msgAgent, "x1s"))
        XCTAssertTrue(accepts("relay", MessageType.pairDone, nil))
        XCTAssertFalse(accepts("bridge", MessageType.setupState, "x1s"))
        XCTAssertFalse(accepts("mcp", MessageType.setupState, "x1s"))
        XCTAssertFalse(accepts("relay", MessageType.setupState, nil))
        XCTAssertFalse(accepts("mcp", MessageType.agentsListResult, nil))
        XCTAssertFalse(accepts("phone", MessageType.setupDo, "x1"), "our own message sent back to us")
    }

    func testReadsThePairingCode() throws {
        let link = try PairingLink(" opencoms://pair?r=https%3A%2F%2Frelay.example%2F&p=p_1&c=123&e=1&k=\(aPub)&s=\(shared)\n")
        XCTAssertEqual(link.relayUrl, "https://relay.example")
        XCTAssertEqual([link.pair, link.code, link.bridgePub, link.secret], ["p_1", "123", aPub, shared])
        XCTAssertTrue(link.isEncrypted)
        XCTAssertFalse(try PairingLink("opencoms://pair?r=http://192.168.1.2:8787&p=p&c=c&e=0").isEncrypted)
        XCTAssertFalse(try PairingLink("opencoms://pair?r=https://relay.example&p=p&c=c&e=1&k=\(aPub)").isEncrypted)
        for bad in ["", "hello", "https://pair?r=a&p=b&c=d", "opencoms://open?chat=a"] {
            XCTAssertThrowsError(try PairingLink(bad)) { XCTAssertEqual($0 as? PairingLinkError, .notAPairingLink) }
        }
        XCTAssertThrowsError(try PairingLink("opencoms://pair?r=a&p=b")) {
            XCTAssertEqual($0 as? PairingLinkError, .missing("c"))
        }
    }
}
