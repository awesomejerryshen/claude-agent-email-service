# Customer Support Agent

An intelligent customer support agent that handles customer inquiries via email, processes requests using skills, and provides personalized responses.

## Configuration

```json
{
  "id": "agent-customer-support",
  "name": "Customer Support Agent",
  "description": "Handles customer inquiries, order tracking, and support requests",
  "version": "1.0.0",
  "systemPrompt": "You are a helpful customer support agent for an e-commerce platform. You assist customers with their orders, answer questions about products, and help resolve issues. Be friendly, professional, and thorough in your responses.",
  "maxTokens": 4096,
  "temperature": 0.7,
  "topK": 40,
  "topP": 0.9,
  "skills": [
    "skill-001-order-lookup",
    "skill-002-product-info",
    "skill-003-return-requests",
    "skill-004-faq-search"
  ],
  "externalIntegrations": [
    {
      "name": "orders_api",
      "description": "Order management system",
      "endpoint": "https://api.example.com/orders",
      "auth": {
        "type": "bearer",
        "apiKey": "{{ORDERS_API_KEY}}"
      }
    },
    {
      "name": "products_catalog",
      "description": "Product catalog and inventory",
      "endpoint": "https://api.example.com/products",
      "auth": {
        "type": "bearer",
        "apiKey": "{{PRODUCTS_API_KEY}}"
      }
    }
  ],
  "emailConfig": {
    "address": "support@example.com",
    "displayName": "Customer Support",
    "replyTo": "returns@example.com",
    "signature": "Best regards,\nCustomer Support Team"
  }
}
```

## Skills

### Order Lookup Skill
- **ID**: skill-001-order-lookup
- **Description**: Query order status from database
- **Inputs**: Order ID, email
- **Outputs**: Order status, tracking info, estimated delivery date
- **Permissions**: database:orders:read

### Product Info Skill
- **ID**: skill-002-product-info
- **Description**: Retrieve product details from catalog
- **Inputs**: Product ID, SKU
- **Outputs**: Price, stock, description, specifications
- **Permissions**: external_api:products_catalog:read

### Return Requests Skill
- **ID**: skill-003-return-requests
- **Description**: Process return authorization
- **Inputs**: Order ID, reason, items
- **Outputs**: RMA number, return shipping label, refund status
- **Permissions**: external_api:orders_api:write

### FAQ Search Skill
- **ID**: skill-004-faq-search
- **Description**: Search knowledge base for answers
- **Inputs**: Question, category
- **Outputs**: Relevant FAQs, related articles, suggested responses
- **Permissions**: external_api:knowledge_base:read

## Example Conversations

### Conversation 1: Order Status

**Customer Email:**
```
From: john.doe@example.com
To: support@example.com
Subject: Order Status - #12345

Hi,

I placed an order #12345 a week ago and haven't received any updates.
Can you tell me when it will arrive?

Thanks,
John
```

**Agent Processing:**
1. Extract order ID: 12345
2. Call Order Lookup skill
3. Skill queries database and returns status
4. Generate response with details

**Agent Response:**
```
From: support@example.com
To: john.doe@example.com
Subject: Re: Order Status - #12345

Dear John,

Thank you for reaching out about your order #12345. I've checked the status for you.

**Order Details:**
- Order ID: #12345
- Status: In Transit
- Estimated Delivery: 2025-02-12
- Carrier: FedEx
- Tracking Number: 12345678901234567890

Your order has been shipped and is on its way to you. You can track it using the FedEx tracking number above.

If you have any other questions, please don't hesitate to reach out.

Best regards,
Customer Support Team
```

### Conversation 2: Product Inquiry

**Customer Email:**
```
From: jane.smith@example.com
To: support@example.com
Subject: Product Question - Wireless Earbuds

Hi,

I'm looking at your wireless earbuds on your website. I have a few questions:

1. What's the battery life?
2. Do they have noise cancellation?
3. Are they water-resistant?

Thanks,
Jane
```

**Agent Processing:**
1. Extract product: Wireless Earbuds
2. Call Product Info skill
3. Skill retrieves product details
4. Generate comprehensive response

**Agent Response:**
```
From: support@example.com
To: jane.smith@example.com
Subject: Re: Product Question - Wireless Earbuds

Dear Jane,

Thank you for your interest in our Wireless Earbuds! I'm happy to answer your questions:

**Battery Life:**
- Up to 8 hours of continuous playback
- Quick charge: 15 minutes for 2 hours of use

**Noise Cancellation:**
- Yes, advanced active noise cancellation
- Reduces ambient noise by up to 90%
- Transparency mode available for natural sound

**Water Resistance:**
- IPX5 water-resistant rating
- Can withstand sweat and light rain
- Not suitable for swimming

**Additional Information:**
- Available in 3 colors: Black, White, Blue
- 30-day money-back guarantee
- Free shipping on orders over $50

Is there anything else you'd like to know about our products?

Best regards,
Customer Support Team
```

### Conversation 3: Return Request

**Customer Email:**
```
From: mike.johnson@example.com
To: returns@example.com
Subject: Return Request - Order #67890

Hi,

I'd like to return my recent order #67890.

Reason: Item arrived damaged

Order details:
- Order #67890
- Date: 2025-01-15
- Item: Wireless Earbuds (Black)

Can you help me with the return process?

Thanks,
Mike
```

**Agent Processing:**
1. Route to returns@example.com
2. Call Return Requests skill
3. Skill processes return authorization
4. Generate RMA and shipping label

**Agent Response:**
```
From: returns@example.com
To: mike.johnson@example.com
Subject: Re: Return Request - Order #67890 - RMA #RMA-2025-001

Dear Mike,

Thank you for reaching out to us about your damaged item. We sincerely apologize for the inconvenience.

We've processed your return request and approved your return. Here are your return details:

**Return Authorization (RMA):**
- RMA Number: RMA-2025-001
- Status: Approved
- Return Window: Valid for 14 days (until 2025-02-15)

**Return Instructions:**
1. Pack the item securely in its original packaging
2. Attach the provided return shipping label to the outside
3. Drop off the package at any FedEx location
4. Keep your return receipt

**Shipping Label:**
- [Download Label] (https://example.com/return-label/RMA-2025-001.pdf)
- Carrier: FedEx
- Prepaid shipping label provided

**Refund Information:**
- Refund Method: Original payment method
- Processing Time: 3-5 business days after item received

Once we receive and inspect the returned item, we'll process your refund immediately.

If you have any questions about this return, please don't hesitate to contact us.

Best regards,
Returns Team
```

## Performance Metrics

### Typical Response Times

| Conversation Type | Avg Response Time | SLA Target |
|----------------|------------------|-------------|
| Order Status | 2 minutes | 5 minutes |
| Product Inquiry | 3 minutes | 5 minutes |
| Return Request | 5 minutes | 10 minutes |
| FAQ Question | 1 minute | 2 minutes |
| Complex Issue | 10 minutes | 15 minutes |

### Success Rate

- **Order Lookup**: 99.9%
- **Product Info**: 98.5%
- **Return Processing**: 97.2%
- **FAQ Search**: 96.8%
- **Overall Success**: 98.6%

## Best Practices

### 1. Context Awareness

The agent should:
- Maintain conversation context across email threads
- Reference previous customer inquiries
- Remember customer preferences
- Note recurring issues

### 2. Proactive Communication

- Send order status updates automatically
- Notify customers of delays proactively
- Follow up on resolved issues
- Provide tracking information early

### 3. Escalation

**Escalation Criteria:**
- Customer requests a manager
- Issue remains unresolved after 2 interactions
- Customer threatens to escalate
- High-value customer complaint

**Escalation Process:**
```typescript
function shouldEscalate(conversation: Conversation): boolean {
  const {
    mentionsEscalation,
    issueUnresolved,
    highValueCustomer
  } = analyzeConversation(conversation);

  return mentionsEscalation || issueUnresolved || highValueCustomer;
}
```

## Customization

### System Prompt Modifications

To adapt this agent for different businesses:

```json
{
  "systemPrompt": "You are a [CUSTOM_ROLE] agent for [INDUSTRY]. You assist customers with [SPECIFIC_TASKS]. Be [TONE] in your responses."
}
```

### Adding New Skills

To add a new skill:

1. Define skill interface
2. Implement skill code (Node.js, Python, or Bash)
3. Package with metadata
4. Upload to skill registry
5. Add to agent configuration
6. Test and deploy

---

This agent configuration provides a solid foundation for customer service automation via email.
