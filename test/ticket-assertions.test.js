import assert from "node:assert/strict";
import test from "node:test";
import { expectCanonicalTicket, expectDecodedTicket, expectTicketCopy } from "../tests/ticket-assertions.js";

const expected = "K7M9" + "Q3XA";
const wrong = "ABCD" + "EFGH";
const malformed = expected + "!";

function failsPrivately(check, message) {
  assert.throws(check, error => {
    assert.ok(error.message.includes(message));
    for (const value of [malformed, expected, wrong]) {
      assert.ok(!error.message.includes(value), "Assertion exposed ticket data");
    }
    return true;
  });
}

test("valid ticket, decoded QR and clipboard match the API", async () => {
  expectCanonicalTicket(expected);
  expectDecodedTicket(expected, expected);
  await expectTicketCopy(async () => "K7M9" + "-Q3XA", expected);
});

test("invalid API ticket fails without echoing the input", () => {
  failsPrivately(() => expectCanonicalTicket(malformed), "canonical format");
});

test("QR mismatch fails without echoing either ticket", () => {
  failsPrivately(() => expectDecodedTicket(wrong, expected), "QR must decode");
});

test("unreadable QR fails without echoing the API ticket", () => {
  failsPrivately(() => expectDecodedTicket(undefined, expected), "QR must decode");
});
