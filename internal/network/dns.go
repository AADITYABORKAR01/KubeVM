package network

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	gorqlite "github.com/rqlite/gorqlite"
)

// DNSRecord is the response shape for a single DNS record.
type DNSRecord struct {
	VMName   string `json:"vmName"`
	Hostname string `json:"hostname"`
	IP       string `json:"ip"`
}

// CreateDNSRecordRequest is the request body for creating a DNS record.
type CreateDNSRecordRequest struct {
	Hostname string `json:"hostname" binding:"required"`
	VMName   string `json:"vmName" binding:"required"`
	IP       string `json:"ip" binding:"required"`
}

// ListDNSRecords godoc
// @Summary      List DNS records
// @Description  Returns all DNS records stored in the rqlite vm_tags table with key prefix "dns:"
// @Tags         network
// @Produce      json
// @Success      200  {array}   DNSRecord
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/dns [get]
func (h *Handler) ListDNSRecords(c *gin.Context) {
	results, err := h.db.Query([]gorqlite.ParameterizedStatement{
		{Query: "SELECT vm_name, key, value FROM vm_tags WHERE key LIKE 'dns:%'"},
	})
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}

	var records []DNSRecord
	if len(results) > 0 {
		for results[0].Next() {
			var vmName, key, value string
			if scanErr := results[0].Scan(&vmName, &key, &value); scanErr != nil {
				continue
			}
			// key format: "dns:<hostname>"
			hostname := strings.TrimPrefix(key, "dns:")
			if hostname == "" {
				continue // skip malformed "dns:" key with no hostname
			}
			records = append(records, DNSRecord{
				VMName:   vmName,
				Hostname: hostname,
				IP:       value,
			})
		}
	}
	if records == nil {
		records = []DNSRecord{}
	}
	c.JSON(http.StatusOK, records)
}

// CreateDNSRecord godoc
// @Summary      Create a DNS record
// @Description  Stores a DNS record in the rqlite vm_tags table as key=dns:<hostname>, value=ip
// @Tags         network
// @Accept       json
// @Produce      json
// @Param        body body CreateDNSRecordRequest true "DNS record"
// @Success      201  {object}  DNSRecord
// @Failure      400  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/dns [post]
func (h *Handler) CreateDNSRecord(c *gin.Context) {
	var req CreateDNSRecordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	key := "dns:" + req.Hostname
	err := h.db.Exec([]gorqlite.ParameterizedStatement{
		{
			Query:     "INSERT OR REPLACE INTO vm_tags (vm_name, key, value) VALUES (?, ?, ?)",
			Arguments: []interface{}{req.VMName, key, req.IP},
		},
	})
	if err != nil {
		apierrors.InternalError(c, fmt.Errorf("storing dns record: %w", err))
		return
	}

	c.JSON(http.StatusCreated, DNSRecord{
		VMName:   req.VMName,
		Hostname: req.Hostname,
		IP:       req.IP,
	})
}

// DeleteDNSRecord godoc
// @Summary      Delete a DNS record
// @Description  Removes a DNS record from the rqlite vm_tags table by hostname
// @Tags         network
// @Produce      json
// @Param        record path string true "Hostname (without dns: prefix)"
// @Success      204
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/dns/{record} [delete]
func (h *Handler) DeleteDNSRecord(c *gin.Context) {
	record := c.Param("record")
	key := "dns:" + record

	err := h.db.Exec([]gorqlite.ParameterizedStatement{
		{
			Query:     "DELETE FROM vm_tags WHERE key = ?",
			Arguments: []interface{}{key},
		},
	})
	if err != nil {
		apierrors.InternalError(c, fmt.Errorf("deleting dns record: %w", err))
		return
	}
	c.Status(http.StatusNoContent)
}
