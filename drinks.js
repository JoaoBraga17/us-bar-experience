const drinks = [

    {
        nome: "Moscow Mule",
        base: "Vodka",
        sabores: ["Cítrico", "Refrescante"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: ["Contém açúcar"],
        versoes: {
        semAlcool: false,
        diet: false
},
        descricao: "Drink refrescante com toque cítrico e espuma de gengibre.",

        ingredientes: [
            "50 ml de vodka",
            "Suco de limão",
            "Xarope de gengibre",
            "Água com gás",
            "Espuma de gengibre"
        ]
    },

    {
        nome: "Caipirinha",
        base: "Cachaça",
        sabores: ["Cítrico", "Doce"],
        alcoolico: true,
        disponivel: true,
       alergenicos: [],
caracteristicas: ["Contém açúcar"],

versoes: {
    semAlcool: false,
    diet: false
},

        descricao: "Clássico brasileiro preparado com cachaça e limão.",

        ingredientes: [
            "Cachaça",
            "Limão",
            "Açúcar",
            "Gelo"
        ]
    },

    {
        nome: "Mojito",
        base: "Rum",
        sabores: ["Cítrico", "Refrescante", "Aromático"],
        alcoolico: true,
        disponivel: true,
       alergenicos: [],
caracteristicas: ["Contém açúcar"],
versoes: {
    semAlcool: false,
    diet: false
},

        descricao: "Combinação refrescante de rum, hortelã e limão.",

        ingredientes: [
            "Rum",
            "Limão",
            "Hortelã",
            "Açúcar",
            "Água com gás"
        ]
    },

    {
        nome: "Virgin Mojito",
        base: "Sem álcool",
        sabores: ["Cítrico", "Refrescante", "Aromático"],
        alcoolico: false,
        disponivel: true,
      alergenicos: [],
caracteristicas: ["Contém açúcar"],

        versoes: {
        semAlcool: true,
        diet: false
},

        descricao: "Versão sem álcool, refrescante e aromática do Mojito.",

        ingredientes: [
            "Limão",
            "Hortelã",
            "Açúcar",
            "Água com gás"
        ]
    },

    {
        nome: "Manhattan",
        base: "Whisky",
        sabores: ["Amargo", "Aromático"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Clássico sofisticado com whisky e notas aromáticas.",
        ingredientes: ["Whisky", "Vermute tinto", "Bitter aromático"]
    },

    {
        nome: "Negroni",
        base: "Gin",
        sabores: ["Amargo", "Aromático"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Drink italiano de sabor intenso, amargo e aromático.",
        ingredientes: ["Gin", "Campari", "Vermute tinto"]
    },

    {
        nome: "Cosmopolitan",
        base: "Vodka",
        sabores: ["Cítrico", "Doce"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Drink elegante com notas cítricas e frutadas.",
        ingredientes: ["Vodka", "Licor de laranja", "Suco de cranberry", "Limão"]
    },

    {
        nome: "Campari Spritz",
        base: "Campari",
        sabores: ["Amargo", "Refrescante"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Drink leve e borbulhante com amargor marcante.",
        ingredientes: ["Campari", "Espumante", "Água com gás"]
    },

    {
        nome: "Sex on the Beach",
        base: "Vodka",
        sabores: ["Doce", "Cítrico"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Drink tropical, frutado e de perfil adocicado.",
        ingredientes: ["Vodka", "Licor de pêssego", "Suco de laranja", "Suco de cranberry"]
    },

    {
        nome: "Fitzgerald",
        base: "Gin",
        sabores: ["Cítrico", "Aromático"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Drink cítrico e aromático com gin e bitter.",
        ingredientes: ["Gin", "Limão", "Xarope de açúcar", "Angostura"]
    },

    {
        nome: "Caipiroska",
        base: "Vodka",
        sabores: ["Cítrico", "Doce"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Versão da caipirinha preparada com vodka.",
        ingredientes: ["Vodka", "Limão", "Açúcar", "Gelo"]
    },

    {
        nome: "Piña Colada",
        base: "Rum",
        sabores: ["Doce", "Refrescante"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Clássico tropical com abacaxi e coco.",
        ingredientes: ["Rum", "Abacaxi", "Creme de coco"]
    },

    {
        nome: "Daiquiri",
        base: "Rum",
        sabores: ["Cítrico", "Doce"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Clássico equilibrado entre rum, limão e dulçor.",
        ingredientes: ["Rum", "Limão", "Açúcar"]
    },

    {
        nome: "Cuba Libre",
        base: "Rum",
        sabores: ["Doce", "Cítrico", "Refrescante"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Combinação refrescante de rum, cola e limão.",
        ingredientes: ["Rum", "Refrigerante de cola", "Limão"]
    },

    {
        nome: "Rabo de Galo",
        base: "Cachaça",
        sabores: ["Amargo", "Aromático"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Clássico brasileiro de sabor intenso e perfil herbal.",
        ingredientes: ["Cachaça", "Vermute tinto"]
    },

    {
        nome: "Macunaíma",
        base: "Cachaça",
        sabores: ["Cítrico", "Amargo"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Coquetel brasileiro com notas cítricas e amargas.",
        ingredientes: ["Cachaça", "Limão", "Xarope de açúcar", "Fernet"]
    },

    {
        nome: "Lagoa Azul",
        base: "Vodka",
        sabores: ["Doce", "Cítrico"],
        alcoolico: true,
        disponivel: true,
        alergenicos: [],
        caracteristicas: [],
        versoes: { semAlcool: false, diet: false },
        descricao: "Drink de coloração azul, cítrico e refrescante.",
        ingredientes: ["Vodka", "Curaçau Blue", "Limão", "Refrigerante de limão"]
    },
];