/**
 * Microsoft Graph API Service
 * Used to fetch user profile information and photos.
 */

export async function getUserProfile(instance) {
    const accounts = instance.getAllAccounts();
    if (accounts.length === 0) return null;

    try {
        const response = await instance.acquireTokenSilent({
            scopes: ["User.Read"],
            account: accounts[0]
        });

        const headers = new Headers();
        const bearer = `Bearer ${response.accessToken}`;
        headers.append("Authorization", bearer);

        const options = {
            method: "GET",
            headers: headers
        };

        const profileResponse = await fetch("https://graph.microsoft.com/v1.0/me", options);
        return await profileResponse.json();
    } catch (error) {
        console.error("Error fetching Graph profile:", error);
        return null;
    }
}

export async function getUserPhoto(instance) {
    const accounts = instance.getAllAccounts();
    if (accounts.length === 0) return null;

    try {
        const response = await instance.acquireTokenSilent({
            scopes: ["User.Read"],
            account: accounts[0]
        });

        const headers = new Headers();
        const bearer = `Bearer ${response.accessToken}`;
        headers.append("Authorization", bearer);

        const options = {
            method: "GET",
            headers: headers
        };

        // Fetch user photo as a blob
        const photoResponse = await fetch("https://graph.microsoft.com/v1.0/me/photo/$value", options);
        
        if (!photoResponse.ok) return null;

        const blob = await photoResponse.blob();
        return URL.createObjectURL(blob);
    } catch (error) {
        // Many users don't have a photo set, so we fail gracefully
        console.warn("User photo not found or could not be fetched.");
        return null;
    }
}
