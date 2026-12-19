package shared

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/rivic-q/cryptobom-saas/internal/auth"
	"github.com/sirupsen/logrus"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
)

type GoogleUser struct {
	Sub           string `json:"sub"`
	Name          string `json:"name"`
	GivenName     string `json:"given_name"`
	FamilyName    string `json:"family_name"`
	Picture       string `json:"picture"`
	Email         string `json:"email"`
	EmailVerified bool   `json:"email_verified"`
	HD            string `json:"hd"`
}

type oauthStateEntry struct {
	Edition     string
	Intent      string // "workspace" or "demo"
	RedirectURI string
	CreatedAt   time.Time
}

var (
	oauthStateMu  sync.RWMutex
	oauthStateMap = make(map[string]oauthStateEntry)
)

const oauthStateTTL = 15 * time.Minute

func resolveGoogleOAuthRedirectURL() string {
	if redirectURL := strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_REDIRECT_URL")); redirectURL != "" {
		return redirectURL
	}
	port := strings.TrimSpace(os.Getenv("CRYPTOBOM_PORT"))
	if port == "" {
		port = "8080"
	}
	return fmt.Sprintf("http://localhost:%s/api/v1/auth/google/callback", port)
}

func buildGoogleOAuthConfig(overrideRedirect string) *oauth2.Config {
	clientID := strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_CLIENT_ID"))
	clientSecret := strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_CLIENT_SECRET"))
	if clientID == "" || clientSecret == "" {
		return nil
	}
	redirectURL := strings.TrimSpace(overrideRedirect)
	if redirectURL == "" {
		redirectURL = resolveGoogleOAuthRedirectURL()
	}
	return &oauth2.Config{
		ClientID:     clientID,
		ClientSecret: clientSecret,
		RedirectURL:  redirectURL,
		Scopes: []string{
			"https://www.googleapis.com/auth/userinfo.email",
			"https://www.googleapis.com/auth/userinfo.profile",
			"openid",
		},
		Endpoint: google.Endpoint,
	}
}

func initGoogleOAuthConfig() *oauth2.Config {
	return buildGoogleOAuthConfig("")
}

func isAllowedRedirectOverride(candidate string) bool {
	if candidate == "" {
		return false
	}
	parsed, err := url.Parse(candidate)
	if err != nil || parsed.Host == "" {
		return false
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" {
		return false
	}
	host := strings.ToLower(parsed.Hostname())
	// Allow explicit configured URI or localhost dev origins ending in /oauth/callback or /google/callback
	configured := resolveGoogleOAuthRedirectURL()
	if strings.EqualFold(candidate, configured) {
		return true
	}
	if (host == "localhost" || host == "127.0.0.1") &&
		(strings.HasSuffix(parsed.Path, "/oauth/callback") || strings.HasSuffix(parsed.Path, "/google/callback")) {
		return true
	}
	return false
}

func generateOAuthState() string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func storeOAuthState(state string, entry oauthStateEntry) {
	oauthStateMu.Lock()
	defer oauthStateMu.Unlock()
	now := time.Now()
	for k, v := range oauthStateMap {
		if now.Sub(v.CreatedAt) > oauthStateTTL {
			delete(oauthStateMap, k)
		}
	}
	oauthStateMap[state] = entry
}

func consumeOAuthState(state string) (oauthStateEntry, bool) {
	oauthStateMu.Lock()
	defer oauthStateMu.Unlock()
	entry, ok := oauthStateMap[state]
	if !ok {
		return oauthStateEntry{}, false
	}
	delete(oauthStateMap, state)
	if time.Since(entry.CreatedAt) > oauthStateTTL {
		return oauthStateEntry{}, false
	}
	return entry, true
}

func GoogleLoginHandler(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		overrideRedirect := strings.TrimSpace(c.Query("redirect_uri"))
		if !isAllowedRedirectOverride(overrideRedirect) {
			overrideRedirect = ""
		}
		config := buildGoogleOAuthConfig(overrideRedirect)
		if config == nil {
			c.JSON(http.StatusBadGateway, gin.H{
				"error":   "Google OAuth not configured",
				"message": "Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET",
			})
			return
		}

		state := generateOAuthState()
		edition := normalizeAuthEdition(c.DefaultQuery("edition", "enterprise"))
		intent := strings.ToLower(strings.TrimSpace(c.DefaultQuery("intent", "workspace")))
		if intent != "demo" {
			intent = "workspace"
		}

		storeOAuthState(state, oauthStateEntry{
			Edition:     edition,
			Intent:      intent,
			RedirectURI: config.RedirectURL,
			CreatedAt:   time.Now(),
		})

		redirectURL := config.AuthCodeURL(
			state,
			oauth2.AccessTypeOffline,
			oauth2.SetAuthURLParam("prompt", "select_account"),
		)
		logger.WithFields(logrus.Fields{
			"edition":      edition,
			"intent":       intent,
			"redirect_uri": config.RedirectURL,
		}).Info("Initiating Google OAuth sign-in")

		c.JSON(http.StatusOK, gin.H{
			"auth_url":     redirectURL,
			"state":        state,
			"redirect_uri": config.RedirectURL,
		})
	}
}

func GoogleCallbackHandler(logger *logrus.Logger, service *auth.AuthService, allowedDomains []string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if initGoogleOAuthConfig() == nil {
			c.JSON(http.StatusBadGateway, gin.H{"error": "Google OAuth not configured"})
			return
		}

		if oauthErr := c.Query("error"); oauthErr != "" {
			params := url.Values{}
			params.Set("error", oauthErr)
			if desc := c.Query("error_description"); desc != "" {
				params.Set("error_description", desc)
			}
			c.Redirect(http.StatusTemporaryRedirect, buildOAuthFrontendRedirect(params))
			return
		}

		state := c.Query("state")
		code := c.Query("code")

		if state == "" || code == "" {
			params := url.Values{}
			params.Set("error", "missing_code")
			params.Set("error_description", "Google did not return an authorization code or state.")
			c.Redirect(http.StatusTemporaryRedirect, buildOAuthFrontendRedirect(params))
			return
		}

		result, err := completeGoogleOAuth(logger, service, allowedDomains, code, state)
		if err != nil {
			params := url.Values{}
			params.Set("error", "oauth_failed")
			params.Set("error_description", err.Error())
			c.Redirect(http.StatusTemporaryRedirect, buildOAuthFrontendRedirect(params))
			return
		}

		params := url.Values{}
		params.Set("access_token", result.AccessToken)
		params.Set("refresh_token", result.RefreshToken)
		params.Set("edition", result.Edition)
		params.Set("intent", result.Intent)
		params.Set("user_id", result.User.ID)
		params.Set("user_name", result.User.Name)
		params.Set("user_email", result.User.Email)
		params.Set("user_role", result.User.Role)
		params.Set("user_provider", "google")
		if result.GivenName != "" {
			params.Set("user_given_name", result.GivenName)
		}
		if result.FamilyName != "" {
			params.Set("user_family_name", result.FamilyName)
		}
		if result.GoogleSub != "" {
			params.Set("user_google_sub", result.GoogleSub)
		}
		if result.EmailVerified {
			params.Set("user_email_verified", "true")
		}
		if result.Picture != "" {
			params.Set("user_picture", result.Picture)
		}
		c.Redirect(http.StatusTemporaryRedirect, buildOAuthFrontendRedirect(params))
	}
}

type googleOAuthCompletion struct {
	AccessToken     string
	RefreshToken    string
	Edition         string
	Intent          string
	Picture         string
	GivenName       string
	FamilyName      string
	EmailVerified   bool
	GoogleSub       string
	AuthenticatedAt string
	User            *auth.User
}

func completeGoogleOAuth(
	logger *logrus.Logger,
	service *auth.AuthService,
	allowedDomains []string,
	code string,
	state string,
) (*googleOAuthCompletion, error) {
	entry, exists := consumeOAuthState(state)
	if !exists {
		return nil, fmt.Errorf("invalid or expired state parameter — please try signing in with Google again")
	}
	return exchangeGoogleCode(logger, service, allowedDomains, code, entry.RedirectURI, entry.Edition, entry.Intent)
}

func exchangeGoogleCode(
	logger *logrus.Logger,
	service *auth.AuthService,
	allowedDomains []string,
	code string,
	redirectURI string,
	requestedEdition string,
	intent string,
) (*googleOAuthCompletion, error) {
	var config *oauth2.Config
	if redirectURI == "postmessage" {
		base := initGoogleOAuthConfig()
		if base != nil {
			cloned := *base
			cloned.RedirectURL = "postmessage"
			config = &cloned
		}
	} else {
		config = buildGoogleOAuthConfig(redirectURI)
	}
	if config == nil {
		return nil, fmt.Errorf("Google OAuth not configured")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	token, err := config.Exchange(ctx, code)
	if err != nil {
		logger.WithError(err).WithField("redirect_uri", config.RedirectURL).Error("Google OAuth token exchange failed")
		return nil, fmt.Errorf("Google token exchange failed (%v)", err)
	}

	client := config.Client(ctx, token)
	resp, err := client.Get("https://www.googleapis.com/oauth2/v3/userinfo")
	if err != nil {
		logger.WithError(err).Error("Google userinfo request failed")
		return nil, fmt.Errorf("failed to retrieve Google user profile")
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("Google userinfo returned HTTP %d", resp.StatusCode)
	}

	var googleUser GoogleUser
	if err := json.NewDecoder(resp.Body).Decode(&googleUser); err != nil {
		logger.WithError(err).Error("Failed to decode Google user info")
		return nil, fmt.Errorf("failed to parse Google user info")
	}

	if googleUser.Email == "" {
		return nil, fmt.Errorf("Google account did not return an email address")
	}
	if !googleUser.EmailVerified {
		return nil, fmt.Errorf("Google email not verified")
	}

	if len(allowedDomains) > 0 && !workEmailAllowed(googleUser.Email, allowedDomains) {
		return nil, fmt.Errorf("Email domain not allowed")
	}

	displayName := strings.TrimSpace(googleUser.Name)
	if displayName == "" {
		displayName = strings.TrimSpace(googleUser.GivenName + " " + googleUser.FamilyName)
	}
	if displayName == "" {
		displayName = strings.Split(googleUser.Email, "@")[0]
	}

	existingUser, err := service.GetUserByEmail(googleUser.Email)
	if err != nil {
		newUser := &auth.User{
			Email:    strings.ToLower(strings.TrimSpace(googleUser.Email)),
			Name:     displayName,
			Password: fmt.Sprintf("google-oauth-%s-%s", googleUser.Sub, generateOAuthState()[:16]),
			Role:     "admin",
		}
		if err := service.Register(newUser); err != nil {
			logger.WithError(err).Error("Failed to create user from Google OAuth")
			return nil, fmt.Errorf("failed to create user account")
		}
		existingUser = newUser
	}

	edition := normalizeAuthEdition(requestedEdition)
	if edition == "" {
		edition = editionForRole(existingUser.Role, "enterprise")
	}
	if intent != "demo" {
		intent = "workspace"
	}

	accessToken, err := service.TokenManager().GenerateToken(existingUser, edition)
	if err != nil {
		return nil, fmt.Errorf("failed to generate access token")
	}

	refreshToken, err := service.TokenManager().GenerateRefreshToken(existingUser)
	if err != nil {
		return nil, fmt.Errorf("failed to generate refresh token")
	}

	logger.WithFields(logrus.Fields{
		"email":        existingUser.Email,
		"edition":      edition,
		"intent":       intent,
		"redirect_uri": config.RedirectURL,
	}).Info("Google OAuth sign-in succeeded")

	return &googleOAuthCompletion{
		AccessToken:     accessToken,
		RefreshToken:    refreshToken,
		Edition:         edition,
		Intent:          intent,
		Picture:         googleUser.Picture,
		GivenName:       googleUser.GivenName,
		FamilyName:      googleUser.FamilyName,
		EmailVerified:   googleUser.EmailVerified,
		GoogleSub:       googleUser.Sub,
		AuthenticatedAt: time.Now().UTC().Format(time.RFC3339),
		User:            existingUser,
	}, nil
}

func GoogleExchangeHandler(logger *logrus.Logger, service *auth.AuthService, allowedDomains []string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if initGoogleOAuthConfig() == nil {
			c.JSON(http.StatusBadGateway, gin.H{"error": "Google OAuth not configured"})
			return
		}

		var req struct {
			Code        string `json:"code"`
			State       string `json:"state"`
			RedirectURI string `json:"redirect_uri"`
			Edition     string `json:"edition"`
			Intent      string `json:"intent"`
		}
		if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Code) == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Missing Google authorization code"})
			return
		}

		var (
			result *googleOAuthCompletion
			err    error
		)
		if req.RedirectURI == "postmessage" {
			// Google Identity Services popup Code Model (redirect_uri="postmessage")
			result, err = exchangeGoogleCode(logger, service, allowedDomains, req.Code, "postmessage", req.Edition, req.Intent)
		} else {
			if strings.TrimSpace(req.State) == "" {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Missing state parameter"})
				return
			}
			result, err = completeGoogleOAuth(logger, service, allowedDomains, req.Code, req.State)
		}
		if err != nil {
			status := http.StatusInternalServerError
			msg := err.Error()
			if strings.Contains(msg, "invalid or expired state") ||
				msg == "Google email not verified" ||
				msg == "Email domain not allowed" {
				status = http.StatusForbidden
			}
			c.JSON(status, gin.H{"error": msg})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"access_token":  result.AccessToken,
			"refresh_token": result.RefreshToken,
			"intent":        result.Intent,
			"user": authUserResponse{
				ID:              result.User.ID,
				Name:            result.User.Name,
				GivenName:       result.GivenName,
				FamilyName:      result.FamilyName,
				Email:           result.User.Email,
				EmailVerified:   result.EmailVerified,
				Role:            result.User.Role,
				Picture:         result.Picture,
				Provider:        "google",
				GoogleSub:       result.GoogleSub,
				AuthenticatedAt: result.AuthenticatedAt,
			},
			"edition": result.Edition,
		})
	}
}

func finishGoogleSignIn(
	logger *logrus.Logger,
	service *auth.AuthService,
	allowedDomains []string,
	googleUser GoogleUser,
	requestedEdition string,
	intent string,
	method string,
) (*googleOAuthCompletion, error) {
	if googleUser.Email == "" {
		return nil, fmt.Errorf("Google account did not return an email address")
	}
	if !googleUser.EmailVerified {
		return nil, fmt.Errorf("Google email not verified")
	}

	if len(allowedDomains) > 0 && !workEmailAllowed(googleUser.Email, allowedDomains) {
		return nil, fmt.Errorf("Email domain not allowed")
	}

	displayName := strings.TrimSpace(googleUser.Name)
	if displayName == "" {
		displayName = strings.TrimSpace(googleUser.GivenName + " " + googleUser.FamilyName)
	}
	if displayName == "" {
		displayName = strings.Split(googleUser.Email, "@")[0]
	}

	existingUser, err := service.GetUserByEmail(googleUser.Email)
	if err != nil {
		newUser := &auth.User{
			Email:    strings.ToLower(strings.TrimSpace(googleUser.Email)),
			Name:     displayName,
			Password: fmt.Sprintf("google-oauth-%s-%s", googleUser.Sub, generateOAuthState()[:16]),
			Role:     "admin",
		}
		if err := service.Register(newUser); err != nil {
			logger.WithError(err).Error("Failed to create user from Google OAuth")
			return nil, fmt.Errorf("failed to create user account")
		}
		existingUser = newUser
	}

	edition := normalizeAuthEdition(requestedEdition)
	if edition == "" {
		edition = editionForRole(existingUser.Role, "enterprise")
	}
	if intent != "demo" {
		intent = "workspace"
	}

	accessToken, err := service.TokenManager().GenerateToken(existingUser, edition)
	if err != nil {
		return nil, fmt.Errorf("failed to generate access token")
	}

	refreshToken, err := service.TokenManager().GenerateRefreshToken(existingUser)
	if err != nil {
		return nil, fmt.Errorf("failed to generate refresh token")
	}

	logger.WithFields(logrus.Fields{
		"email":   existingUser.Email,
		"edition": edition,
		"intent":  intent,
		"method":  method,
	}).Info("Google OAuth sign-in succeeded")

	return &googleOAuthCompletion{
		AccessToken:     accessToken,
		RefreshToken:    refreshToken,
		Edition:         edition,
		Intent:          intent,
		Picture:         googleUser.Picture,
		GivenName:       googleUser.GivenName,
		FamilyName:      googleUser.FamilyName,
		EmailVerified:   googleUser.EmailVerified,
		GoogleSub:       googleUser.Sub,
		AuthenticatedAt: time.Now().UTC().Format(time.RFC3339),
		User:            existingUser,
	}, nil
}

// GoogleTokenVerifyHandler verifies a Google OAuth 2.0 access token obtained via
// Google Identity Services (GIS Token Model) directly against Google's tokeninfo
// and userinfo endpoints, confirms the token audience matches GOOGLE_OAUTH_CLIENT_ID,
// and mints a signed RivicQ JWT + verified Google profile (no client secret needed).
func GoogleTokenVerifyHandler(logger *logrus.Logger, service *auth.AuthService, allowedDomains []string) gin.HandlerFunc {
	return func(c *gin.Context) {
		expectedClientID := strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_CLIENT_ID"))
		if expectedClientID == "" {
			c.JSON(http.StatusBadGateway, gin.H{"error": "Google OAuth Client ID is not configured"})
			return
		}

		var req struct {
			AccessToken string `json:"access_token"`
			Edition     string `json:"edition"`
			Intent      string `json:"intent"`
		}
		if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.AccessToken) == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Missing Google access_token"})
			return
		}

		ctx, cancel := context.WithTimeout(c.Request.Context(), 15*time.Second)
		defer cancel()
		httpClient := &http.Client{Timeout: 12 * time.Second}

		// 1. Verify token audience with Google's official tokeninfo endpoint
		tokenInfoURL := "https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=" + url.QueryEscape(strings.TrimSpace(req.AccessToken))
		tiReq, err := http.NewRequestWithContext(ctx, http.MethodGet, tokenInfoURL, nil)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to build Google verification request"})
			return
		}
		tiResp, err := httpClient.Do(tiReq)
		if err != nil {
			logger.WithError(err).Error("Google tokeninfo request failed")
			c.JSON(http.StatusBadGateway, gin.H{"error": "Failed to verify Google access token"})
			return
		}
		defer func() { _ = tiResp.Body.Close() }()
		if tiResp.StatusCode != http.StatusOK {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid or expired Google access token"})
			return
		}
		var tokenInfo struct {
			Aud string `json:"aud"`
			Azp string `json:"azp"`
		}
		if err := json.NewDecoder(tiResp.Body).Decode(&tokenInfo); err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Unable to decode Google token metadata"})
			return
		}
		if tokenInfo.Aud != expectedClientID && tokenInfo.Azp != expectedClientID {
			logger.WithFields(logrus.Fields{
				"expected_client_id": expectedClientID,
				"token_aud":          tokenInfo.Aud,
				"token_azp":          tokenInfo.Azp,
			}).Warn("Rejected Google token issued for a different client ID")
			c.JSON(http.StatusForbidden, gin.H{"error": "Google token was not issued for this application"})
			return
		}

		// 2. Fetch authoritative verified profile from Google's userinfo endpoint
		uiReq, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://www.googleapis.com/oauth2/v3/userinfo", nil)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to build Google profile request"})
			return
		}
		uiReq.Header.Set("Authorization", "Bearer "+strings.TrimSpace(req.AccessToken))
		uiResp, err := httpClient.Do(uiReq)
		if err != nil {
			logger.WithError(err).Error("Google userinfo request failed")
			c.JSON(http.StatusBadGateway, gin.H{"error": "Failed to retrieve Google user profile"})
			return
		}
		defer func() { _ = uiResp.Body.Close() }()
		if uiResp.StatusCode != http.StatusOK {
			c.JSON(http.StatusUnauthorized, gin.H{"error": fmt.Sprintf("Google userinfo returned HTTP %d", uiResp.StatusCode)})
			return
		}

		var googleUser GoogleUser
		if err := json.NewDecoder(uiResp.Body).Decode(&googleUser); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to parse Google user profile"})
			return
		}

		result, err := finishGoogleSignIn(logger, service, allowedDomains, googleUser, req.Edition, req.Intent, "gis_token")
		if err != nil {
			status := http.StatusInternalServerError
			if err.Error() == "Google email not verified" || err.Error() == "Email domain not allowed" {
				status = http.StatusForbidden
			}
			c.JSON(status, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"access_token":  result.AccessToken,
			"refresh_token": result.RefreshToken,
			"intent":        result.Intent,
			"user": authUserResponse{
				ID:              result.User.ID,
				Name:            result.User.Name,
				GivenName:       result.GivenName,
				FamilyName:      result.FamilyName,
				Email:           result.User.Email,
				EmailVerified:   result.EmailVerified,
				Role:            result.User.Role,
				Picture:         result.Picture,
				Provider:        "google",
				GoogleSub:       result.GoogleSub,
				AuthenticatedAt: result.AuthenticatedAt,
			},
			"edition": result.Edition,
		})
	}
}

func GoogleOAuthStatusHandler(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		clientID := strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_CLIENT_ID"))
		config := initGoogleOAuthConfig()
		enabled := clientID != ""
		payload := gin.H{
			"google_oauth_enabled": enabled,
			"client_id_configured": enabled,
			"token_login_enabled":  enabled,
			"code_exchange_ready":  config != nil,
		}
		if enabled {
			payload["client_id"] = clientID
			payload["redirect_uri"] = resolveGoogleOAuthRedirectURL()
		}
		c.JSON(http.StatusOK, payload)
	}
}
