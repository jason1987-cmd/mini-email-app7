const imaps = require("imap-simple");

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return jsonResponse(405, { message: "Method Not Allowed" });
  }

  let connection;

  try {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
      return jsonResponse(500, {
        success: false,
        message: "Missing Gmail environment variables."
      });
    }

    const config = {
      imap: {
        user: process.env.GMAIL_USER,
        password: process.env.GMAIL_APP_PASSWORD,
        host: "imap.gmail.com",
        port: 993,
        tls: true,
        authTimeout: 10000
      }
    };

    connection = await imaps.connect(config);
    await connection.openBox("INBOX");

    const searchCriteria = ["ALL"];
    const fetchOptions = {
      bodies: ["HEADER.FIELDS (FROM SUBJECT DATE)"],
      struct: true,
      markSeen: false
    };

    const messages = await connection.search(searchCriteria, fetchOptions);
    const latestMessages = messages.slice(-5).reverse();

    const inbox = latestMessages.map((item) => {
      const headerPart = item.parts.find((part) =>
        part.which && part.which.includes("HEADER.FIELDS")
      );

      const body = headerPart?.body || {};

      return {
        from: Array.isArray(body.from) ? body.from[0] : "Unknown sender",
        subject: Array.isArray(body.subject) ? body.subject[0] : "(No Subject)",
        date: Array.isArray(body.date) ? body.date[0] : null
      };
    });

    connection.end();

    return jsonResponse(200, {
      success: true,
      count: inbox.length,
      emails: inbox
    });
  } catch (error) {
    console.error("IMAP ERROR:", error);

    if (connection) {
      try {
        connection.end();
      } catch {}
    }

    return jsonResponse(500, {
      success: false,
      message: "Failed to read inbox.",
      error: error.message
    });
  }
};

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  };
}