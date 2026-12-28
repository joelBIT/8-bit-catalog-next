import { betterAuth, User } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { createAuthMiddleware } from "better-auth/api";
import { databaseClient } from "./_db/db";
import ResetPasswordEmail from "./_components/email/ResetPasswordEmail";
import ActivationEmail from "./_components/email/ActivationEmail";
import * as verificationSchema from "./_db/schema/auth/verifications";
import * as sessionSchema from "./_db/schema/auth/sessions";
import * as accountSchema from "./_db/schema/auth/accounts";
import * as userSchema from "./_db/schema/auth/users";
import * as profileSchema from "./_db/schema/profiles";
import * as addressesSchema from "./_db/schema/addresses";
import { ROLE_ADMIN, ROLE_USER, URL_LOGIN_PAGE } from "./_utils/utils";
import { ensureProfileAndAddress } from "./_db/users-db";
import { sendEmail } from "./_utils/email";
import { enforceAuthLimits, forgetSuccessfulLogin } from "./_utils/auth-limits";

export const auth = betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    // Errors that have no errorCallbackURL to go to, e.g. an expired Google sign-in, would otherwise show Better Auth's own page
    onAPIError: {
        errorURL: URL_LOGIN_PAGE
    },
    database: drizzleAdapter(databaseClient, {
        provider: "pg",
        schema: {
            ...addressesSchema,
            ...profileSchema,
            ...sessionSchema,
            ...verificationSchema,
            ...userSchema,
            ...accountSchema
        },
        usePlural: true
    }),
    hooks: {
        // Runs for the public routes (/api/auth/...) and for auth.api calls from server actions, so neither can skip the limits
        before: createAuthMiddleware(async (ctx) => {
            await enforceAuthLimits(ctx.path, ctx.body);
        }),
        after: createAuthMiddleware(async (ctx) => {
            if (ctx.path === '/sign-in/email' && ctx.context.newSession) {     // there is a session only if it succeeded
                await forgetSuccessfulLogin(ctx.body);
            }
        })
    },
    databaseHooks: {
        user: {
            create: {
                after: async (user, ctx) => {
                    // Creates the profile and address in one transaction and copies the default profile image. A failure is only
                    // logged: the user already exists, and getProfileByUserId / getAddressByUserId create anything that is missing
                    // the next time it is needed.
                    try {
                        await ensureProfileAndAddress(user.id);
                    } catch (error) {
                        console.error(`Could not create profile and address for user ${user.id}`, error);
                    }
                }
            }
        }
    },
    emailAndPassword: { 
        enabled: true,
        minPasswordLength: 8,
        revokeSessionsOnPasswordReset: true,
        requireEmailVerification: true,
        // requireEmailVerification: true together with customSyntheticUser. That combination tells Better Auth not to reveal whether an 
        // email is already registered. When someone signs up with an existing email, auth.api.signUpEmail doesn’t throw an error. 
        // It returns a synthetic user: a fake user object with a generated ID, built from the configured customSyntheticUser function. 
        // The response looks like a normal successful sign-up, but nothing is written to the database.
        customSyntheticUser: ({ coreFields, additionalFields, id }) => ({
            ...coreFields,
            // Admin plugin fields (in schema order)
            role: "user", // or the configured defaultRole
            banned: false,
            banReason: null,
            banExpires: null,
            ...additionalFields,
            id
        }),
        sendResetPassword: async ({ user, url, token }) => {
            try {
                await sendEmail({
                    to: user.email,
                    subject: 'Password Reset',
                    react: ResetPasswordEmail(url, user.email, token)
                });
            } catch (error) {
                // Logged, not rethrown: this callback only runs for emails that exist, so an error response here
                // would reveal which addresses are registered
                console.error(error);
            }
        }
    },
    emailVerification: {
        sendOnSignUp: true,
        sendOnSignIn: true,                // a new link when an unverified user signs in with the right password
        autoSignInAfterVerification: true,
        sendVerificationEmail: async ({ user, url }) => {
            await sendEmail({
                to: user.email,
                subject: 'Finish registration',
                react: ActivationEmail(url)
            });
        }
    },
    minPasswordLength: 8,
    session: {
        expiresIn: 60 * 60 * 24 * 7,        // 7 days
        updateAge: 60 * 60 * 24             // 1 day (every 1 day the session expiration is updated)
    },
    socialProviders: {
        google: {
            accessType: "offline",
            prompt: "select_account consent",
            clientId: process.env.GOOGLE_CLIENT_ID as string, 
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string
        }
    },
    plugins: [
        admin({
            defaultRole: ROLE_USER, // role assigned to new users
            adminRoles: [ROLE_ADMIN], // which roles count as "admin"
        }),
        nextCookies()       // make sure this is the last plugin in the array
    ]
});
