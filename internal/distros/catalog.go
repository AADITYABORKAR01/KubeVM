package distros

import (
	"github.com/gin-gonic/gin"
	"go.uber.org/zap"
)

// Version represents a specific distro release.
type Version struct {
	Tag      string `json:"tag"`
	ImageURL string `json:"imageUrl"`
	Latest   bool   `json:"latest"`
}

// Distro represents a Linux distribution available for VM creation.
type Distro struct {
	Name        string    `json:"name"`
	DisplayName string    `json:"displayName"`
	Family      string    `json:"family"`
	Versions    []Version `json:"versions"`
	DefaultUser string    `json:"defaultUser"`
	MinDiskGB   int       `json:"minDiskGb"`
}

// Catalog is the static registry of available Linux distributions.
// Image URLs point to quay.io/containerdisks CDI-compatible container disk images.
var Catalog = []Distro{
	{
		Name: "ubuntu", DisplayName: "Ubuntu", Family: "debian",
		DefaultUser: "ubuntu", MinDiskGB: 10,
		Versions: []Version{
			{Tag: "22.04", ImageURL: "quay.io/containerdisks/ubuntu:22.04"},
			{Tag: "24.04", ImageURL: "quay.io/containerdisks/ubuntu:24.04", Latest: true},
		},
	},
	{
		Name: "fedora", DisplayName: "Fedora", Family: "rhel",
		DefaultUser: "fedora", MinDiskGB: 10,
		Versions: []Version{
			{Tag: "39", ImageURL: "quay.io/containerdisks/fedora:39"},
			{Tag: "40", ImageURL: "quay.io/containerdisks/fedora:40", Latest: true},
		},
	},
	{
		Name: "rocky", DisplayName: "Rocky Linux", Family: "rhel",
		DefaultUser: "rocky", MinDiskGB: 10,
		Versions: []Version{
			{Tag: "8", ImageURL: "quay.io/containerdisks/rockylinux:8"},
			{Tag: "9", ImageURL: "quay.io/containerdisks/rockylinux:9", Latest: true},
		},
	},
	{
		Name: "debian", DisplayName: "Debian", Family: "debian",
		DefaultUser: "debian", MinDiskGB: 10,
		Versions: []Version{
			{Tag: "11", ImageURL: "quay.io/containerdisks/debian:11"},
			{Tag: "12", ImageURL: "quay.io/containerdisks/debian:12", Latest: true},
		},
	},
	{
		Name: "arch", DisplayName: "Arch Linux", Family: "arch",
		DefaultUser: "arch", MinDiskGB: 10,
		Versions: []Version{
			{Tag: "latest", ImageURL: "quay.io/containerdisks/arch:latest", Latest: true},
		},
	},
	{
		Name: "opensuse-leap", DisplayName: "openSUSE Leap", Family: "suse",
		DefaultUser: "opensuse", MinDiskGB: 10,
		Versions: []Version{
			{Tag: "15.5", ImageURL: "quay.io/containerdisks/opensuse:15.5", Latest: true},
		},
	},
	{
		Name: "opensuse-tumbleweed", DisplayName: "openSUSE Tumbleweed", Family: "suse",
		DefaultUser: "opensuse", MinDiskGB: 10,
		Versions: []Version{
			{Tag: "latest", ImageURL: "quay.io/containerdisks/opensuse:tumbleweed", Latest: true},
		},
	},
}

// GetDistro returns a distro by name.
func GetDistro(name string) (*Distro, bool) {
	for i := range Catalog {
		if Catalog[i].Name == name {
			return &Catalog[i], true
		}
	}
	return nil, false
}

// GetLatestVersion returns the latest version for a distro.
func GetLatestVersion(d *Distro) *Version {
	for i := range d.Versions {
		if d.Versions[i].Latest {
			return &d.Versions[i]
		}
	}
	if len(d.Versions) > 0 {
		return &d.Versions[len(d.Versions)-1]
	}
	return nil
}

// Handler serves the distro catalog endpoints.
type Handler struct {
	logger *zap.Logger
}

// NewHandler creates a new distros Handler.
func NewHandler(logger *zap.Logger) *Handler {
	return &Handler{logger: logger}
}

// RegisterRoutes registers catalog routes.
func (h *Handler) RegisterRoutes(rg *gin.RouterGroup) {
	rg.GET("/distros", h.ListDistros)
	rg.GET("/distros/:name", h.GetDistro)
}

// ListDistros godoc
// @Summary      List available distros
// @Description  Returns all Linux distributions available for VM creation
// @Tags         catalog
// @Produce      json
// @Success      200  {array}   distros.Distro
// @Router       /catalog/distros [get]
func (h *Handler) ListDistros(c *gin.Context) {
	c.JSON(200, Catalog)
}

// GetDistro godoc
// @Summary      Get a distro
// @Description  Returns details for a specific Linux distribution
// @Tags         catalog
// @Produce      json
// @Param        name path string true "Distro name (e.g. ubuntu, fedora, rocky)"
// @Success      200  {object}  distros.Distro
// @Failure      404  {object}  apierrors.APIError
// @Router       /catalog/distros/{name} [get]
func (h *Handler) GetDistro(c *gin.Context) {
	name := c.Param("name")
	d, ok := GetDistro(name)
	if !ok {
		c.JSON(404, map[string]string{"error": "distro not found", "code": "NOT_FOUND"})
		return
	}
	c.JSON(200, d)
}
