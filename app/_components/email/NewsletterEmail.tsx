import { Section, Row, Text, Link } from "@react-email/components";

/**
 * This email is sent to the email addresses subscribed for the newsletter.
 */
export default function NewsletterEmail(text: string, unsubscribeUrl: string) {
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
                        { text }
                    </Text>
                </Row>
                <Row>
                    <Text style={{ fontSize: "0.9rem" }}>
                        You get this email because you subscribed. <Link href={unsubscribeUrl}> Unsubscribe </Link>
                    </Text>
                </Row>
            </Section>
        </Section>
    );
}