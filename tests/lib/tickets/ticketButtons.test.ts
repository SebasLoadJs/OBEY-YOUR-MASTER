import ticketButton from "@buttons/ticket";
import { UserFacingError } from "@core/errors";
import { getTicketByChannel, getTicketSetup } from "@database/repositories/ticketRepository";
import { toggleTicketMember } from "@lib/tickets";

jest.mock("@database/repositories/ticketRepository", () => ({
	getTicketByChannel: jest.fn(),
	getTicketSetup: jest.fn(),
}));

jest.mock("@lib/tickets", () => ({
	TICKET_ID: "ticket",
	toggleTicketMember: jest.fn(),
}));

const GUILD = "900000000000000001";
const OWNER = "100000000000000001";
const STAFF = "300000000000000001";
const CHANNEL = "400000000000000001";
const GUEST = "100000000000000002";

describe("ticket member selection", () => {
	it("rejects a ticket owner who does not have the support role, even after the menu was opened", async () => {
		jest.mocked(getTicketSetup).mockResolvedValue({ handlerRoleId: STAFF } as never);
		jest.mocked(getTicketByChannel).mockResolvedValue({ ownerId: OWNER, guildId: GUILD } as never);
		const update = jest.fn();
		const interaction = {
			guild: {
				id: GUILD,
				members: { fetch: jest.fn().mockResolvedValue({ roles: { cache: new Set<string>() } }) },
			},
			user: { id: OWNER },
			channelId: CHANNEL,
			channel: { id: CHANNEL },
			isStringSelectMenu: () => true,
			values: [GUEST],
			update,
		};

		await expect(
			ticketButton.run(interaction as never, { client: {} as never, action: "toggle-member", args: [] }),
		).rejects.toThrow(UserFacingError);
		expect(toggleTicketMember).not.toHaveBeenCalled();
		expect(update).not.toHaveBeenCalled();
	});
});
