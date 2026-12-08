DEFAULT_MODEL_ID = "us.anthropic.claude-3-5-haiku-20241022-v1:0"
PLATFORM_DEFAULT_CLIENT_NAME = "default-completions"


def setCredentials(cls, accessKeyId, secretKey, region, modelId):
    if not accessKeyId or not secretKey or not region:
        raise Exception("AWS access key, secret key, and region are all required.")

    auth = c3.GenaiCore.Llm.Bedrock.Auth.make(
        {
            "name": cls.BEDROCK_AUTH_NAME,
            "awsAccessKeyId": accessKeyId.strip(),
            "awsSecretKey": secretKey.strip(),
            "awsRegion": region.strip(),
        }
    )
    auth.setConfig()
    auth.setSecret()

    cfg = c3.LeaseWiseLlmConfig.inst()
    cfg.setConfigValue("modelId", modelId or DEFAULT_MODEL_ID, c3.ConfigOverride.APP)
    cfg.setConfigValue("credentialsConfigured", True, c3.ConfigOverride.APP)
    return True


def clearCredentials(cls):
    try:
        auth = c3.GenaiCore.Llm.Bedrock.Auth.forName(cls.BEDROCK_AUTH_NAME)
        if auth is not None:
            auth.clearSecret()
    except Exception:
        pass
    cfg = c3.LeaseWiseLlmConfig.inst()
    cfg.setConfigValue("credentialsConfigured", False, c3.ConfigOverride.APP)
    return True


def complete(cls, systemPrompt, userPrompt, maxTokens):
    cfg = c3.LeaseWiseLlmConfig.inst()
    messages = [
        {"role": "system", "content": systemPrompt},
        {"role": "user", "content": userPrompt},
    ]

    # Default path: the platform's already-provisioned completion client.
    # No AWS setup needed — this is what every student/judge_demo call uses
    # unless an admin has explicitly opted into their own AWS account below.
    if not cfg.configValue("credentialsConfigured"):
        client = c3.GenaiCore.Llm.Completion.Client.forName(PLATFORM_DEFAULT_CLIENT_NAME)
        response = client.completion(
            messages=messages,
            options={"returnJson": True, "max_tokens": maxTokens if maxTokens else 2000},
        )
        return _toCompletionResult(response)

    # Advanced override path: an admin connected their own AWS Bedrock account
    # via the Admin page, so route through that instead.
    modelId = cfg.configValue("modelId") or DEFAULT_MODEL_ID
    auth = c3.GenaiCore.Llm.Bedrock.Auth.forName(cls.BEDROCK_AUTH_NAME)
    model = c3.GenaiCore.Llm.Bedrock.Model.make(
        {
            "model": modelId,
            "auth": auth,
            "defaultOptions": {"max_tokens": maxTokens if maxTokens else 2000, "temperature": 0},
        }
    )
    client = c3.GenaiCore.Llm.Completion.Client.make({"model": model})

    response = client.completion(messages=messages, options={"returnJson": True})
    return _toCompletionResult(response)


def _toCompletionResult(response):
    choices = response["choices"] if isinstance(response, dict) else response.get("choices")
    text = choices[0]["message"]["content"]

    usage = response.get("usage") if isinstance(response, dict) else None
    totalTokens = 0
    if isinstance(usage, dict):
        totalTokens = usage.get("total_tokens") or 0

    return c3.LeaseWiseLlmClient.CompletionResult.make({"text": text, "totalTokens": totalTokens})
