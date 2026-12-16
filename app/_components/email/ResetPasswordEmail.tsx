import { Section, Row, Text, Link } from "@react-email/components";

/**
 * This email is sent to the email address supplied when requesting a new password.
 *
 * `url` is the link Better Auth builds. It is only used to get the site's address, which is always set correctly in production
 * (it comes from the same base URL as the rest of auth). The link in the email goes straight to the reset page with the token,
 * so it does not depend on where Better Auth would redirect to.
 */
export default function ResetPasswordEmail(url: string, email: string, token: string) {
    const origin = new URL(url).origin;
    const resetLink = `${origin}/reset?token=${encodeURIComponent(token)}`;

    return (
        <Section>
            <Section>
                <Row>
                    <Text style={{ fontSize: "2rem", fontWeight: "800" }}>
                        The 8-bit Catalog
                    </Text>
                </Row>
                <Row>
                    <Text style={{ fontSize: "1.3rem"}}>
                        Hello, 
                        The 8-bit Catalog has received a request to reset the password for the 8-bit Catalog account 
                        associated with {email}.
                        You can change to a new password by clicking on the link below. 
                    </Text>
                </Row>
                <Row>
                    <Text style={{ fontSize: "1.3rem"}}>
                        Please click on the following link to change your password: <Link href={resetLink}> Change Password </Link>
                    </Text>
                </Row>
                <Row>
                    <Text style={{ fontSize: "1.3rem"}}>
                        If you did not request a new password, please let me know immediately by sending an email to contact@joel-rollny.eu
                    </Text>
                </Row>
                <Row>
                    <Text style={{ fontSize: "1.3rem"}}>
                        You can find answers to many questions and get in touch with me at <Link href={`${origin}/contact`}> contact info </Link>. 
                        I am here to help you at any step along the way.
                    </Text>
                </Row>
            </Section>
        </Section>
    );
}
