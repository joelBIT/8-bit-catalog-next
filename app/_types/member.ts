import type { User } from "../_db/schema/auth/users";

/**
 * A user together with the name of their profile image, as shown in the members list. The image name is empty when
 * the user has no profile row.
 */
export type Member = User & { profileImage: string };
