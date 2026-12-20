package main

import (
	"encoding/json"
	"github.com/hyperledger/fabric-chaincode-go/pkg/cid"
	"github.com/hyperledger/fabric-chaincode-go/shimtest"
	"github.com/hyperledger/fabric-contract-api-go/contractapi"
	"strings"
	"testing"
)

type testIdentity struct {
	cid.ClientIdentity
	role string
}

func (i testIdentity) GetAttributeValue(name string) (string, bool, error) {
	return i.role, name == "role", nil
}
func fixture(t *testing.T) (*contractapi.TransactionContext, *LandRecordContract, string, string) {
	t.Helper()
	s := shimtest.NewMockStub("test", nil)
	s.MockTransactionStart("a")
	t.Cleanup(func() { s.MockTransactionEnd("a") })
	ctx := new(contractapi.TransactionContext)
	ctx.SetStub(s)
	ctx.SetClientIdentity(testIdentity{role: "application-service"})
	seller, buyer := strings.Repeat("a", 64), strings.Repeat("b", 64)
	b, err := json.Marshal(Property{ID: "p", Status: "APPROVED", ClaimantReferenceHMAC: seller})
	if err != nil {
		t.Fatal(err)
	}
	if err = s.PutState(propertyKey("p"), b); err != nil {
		t.Fatal(err)
	}
	return ctx, &LandRecordContract{}, seller, buyer
}
func TestWrongSeller(t *testing.T) {
	ctx, c, s, b := fixture(t)
	if _, err := c.ProposeTransfer(ctx, "x", "p", b, s); err == nil {
		t.Fatal("accepted wrong seller")
	}
}
func TestBuyerAndRole(t *testing.T) {
	ctx, c, s, b := fixture(t)
	if _, err := c.ProposeTransfer(ctx, "x", "p", s, b); err != nil {
		t.Fatal(err)
	}
	if _, err := c.AcceptTransfer(ctx, "x", s); err == nil {
		t.Fatal("wrong buyer")
	}
	if _, err := c.AcceptTransfer(ctx, "x", b); err != nil {
		t.Fatal(err)
	}
	if _, err := c.FinalizeTransfer(ctx, "x"); err == nil {
		t.Fatal("application finalised")
	}
}
func TestFinaliseOnce(t *testing.T) {
	ctx, c, s, b := fixture(t)
	if _, err := c.ProposeTransfer(ctx, "x", "p", s, b); err != nil {
		t.Fatal(err)
	}
	if _, err := c.AcceptTransfer(ctx, "x", b); err != nil {
		t.Fatal(err)
	}
	ctx.SetClientIdentity(testIdentity{role: "authority"})
	if _, err := c.FinalizeTransfer(ctx, "x"); err != nil {
		t.Fatal(err)
	}
	p, err := c.ReadProperty(ctx, "p")
	if err != nil || p.ClaimantReferenceHMAC != b || p.ClaimantVerificationStatus != "NOT_VERIFIED" {
		t.Fatal("wrong state", err)
	}
	if _, err := c.FinalizeTransfer(ctx, "x"); err == nil {
		t.Fatal("repeat finalisation")
	}
}
