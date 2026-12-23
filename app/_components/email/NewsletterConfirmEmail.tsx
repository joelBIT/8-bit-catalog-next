import { Section, Row, Text, Link } from "@react-email/components";

/**
 * Sent when an address is entered in the newsletter form. The address is only saved once the link is used.
 */
export default function NewsletterConfirmEmail(url: string) {
    return (
        <Section>
            <Section>
                <Row>
                    <Text style={{ fontSize: "2rem", fontWeight: "800" }}>
                        The 8-bit Catalog Newsletter
                    </Text>
                </Row>
                <Row>
                    <Text style={{ fontSize: "1.3rem"}}>
                        Someone, hopefully you, asked to subscribe this address. <Link href={url}> Confirm your subscription </Link>
                    </Text>
                    <Text>
                        The link works for 48 hours. If you did not ask for this, ignore this email and you will not be subscribed.
                    </Text>
                </Row>
            </Section>
        </Section>
    );
}